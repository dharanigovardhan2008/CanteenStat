# CanteenStat R Analytics & Forecasting Service (plumber)
# Endpoints: /health, /summary, /correlation, /waste, /forecast

library(plumber)
library(dplyr)
library(forecast)
library(jsonlite)

#* @filter cors
function(res) {
  res$setHeader("Access-Control-Allow-Origin", "*")
  res$setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  res$setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization")
  plumber::forward()
}

calc_mode <- function(x) {
  x <- x[!is.na(x)]
  if (length(x) == 0) return(0)
  ux <- unique(round(x, 2))
  ux[which.max(tabulate(match(round(x, 2), ux)))]
}

# Censored demand adjustment when a daily item sells out before closing (20:00).
adjust_censored_demand <- function(sold, sold_out_hour) {
  if (is.na(sold_out_hour) || is.null(sold_out_hour)) return(sold)
  # Service window ~ 08:00 to 20:00 (12 hours). Earlier sellout implies stronger uncensored demand.
  hours_elapsed <- max(2, min(12, sold_out_hour - 8))
  uplift_factor <- min(1.45, max(1.05, 12 / hours_elapsed))
  round(sold * uplift_factor)
}

#* Health check
#* @get /health
function() {
  list(status = "ok", engine = "R-plumber", version = "1.0.0")
}

#* Descriptive statistics on daily revenue and units sold
#* @post /summary
function(req) {
  body <- jsonlite::fromJSON(req$postBody, simplifyDataFrame = TRUE)
  bills <- as.data.frame(body$bills)
  if (nrow(bills) == 0) {
    return(list(
      revenue = list(mean = 0, median = 0, mode = 0, variance = 0, sd = 0),
      billsPerDay = list(mean = 0, median = 0, mode = 0, variance = 0, sd = 0),
      dailySeries = list()
    ))
  }

  daily <- bills %>%
    group_by(date) %>%
    summarise(
      revenue = sum(total, na.rm = TRUE),
      billCount = n(),
      itemsSold = sum(itemCount, na.rm = TRUE),
      .groups = "drop"
    ) %>%
    arrange(date)

  rev <- daily$revenue
  cnt <- daily$billCount

  list(
    revenue = list(
      mean = round(mean(rev), 2),
      median = round(median(rev), 2),
      mode = round(calc_mode(rev), 2),
      variance = round(ifelse(length(rev) > 1, var(rev), 0), 2),
      sd = round(ifelse(length(rev) > 1, sd(rev), 0), 2)
    ),
    billsPerDay = list(
      mean = round(mean(cnt), 2),
      median = round(median(cnt), 2),
      mode = round(calc_mode(cnt), 2),
      variance = round(ifelse(length(cnt) > 1, var(cnt), 0), 2),
      sd = round(ifelse(length(cnt) > 1, sd(cnt), 0), 2)
    ),
    dailySeries = daily
  )
}

#* Correlation matrix across production, sales, price, and waste
#* @post /correlation
function(req) {
  body <- jsonlite::fromJSON(req$postBody, simplifyDataFrame = TRUE)
  records <- as.data.frame(body$dailyMenuStats)
  if (nrow(records) < 3) {
    return(list(variables = c("production", "sales", "price", "waste"), matrix = list()))
  }

  mat_df <- records %>%
    select(producedQty, soldQty, price, wasteQty) %>%
    mutate(across(everything(), as.numeric))

  cor_mat <- cor(mat_df, use = "pairwise.complete.obs", method = "pearson")
  cor_mat[is.na(cor_mat)] <- 0

  list(
    variables = c("production", "sales", "price", "waste"),
    matrix = round(cor_mat, 3)
  )
}

#* Waste analysis: highest-waste items and weekday patterns
#* @post /waste
function(req) {
  body <- jsonlite::fromJSON(req$postBody, simplifyDataFrame = TRUE)
  waste <- as.data.frame(body$wasteRecords)
  if (nrow(waste) == 0) {
    return(list(byItem = list(), byWeekday = list()))
  }

  by_item <- waste %>%
    group_by(productId, productName) %>%
    summarise(
      totalProduced = sum(producedQty, na.rm = TRUE),
      totalSold = sum(soldQty, na.rm = TRUE),
      totalWaste = sum(wasteQty, na.rm = TRUE),
      totalWasteCost = round(sum(wasteCost, na.rm = TRUE), 2),
      avgWastePct = round(mean(wastePct, na.rm = TRUE), 1),
      .groups = "drop"
    ) %>%
    arrange(desc(totalWasteCost))

  waste$weekday <- weekdays(as.Date(waste$date), abbreviate = TRUE)
  by_weekday <- waste %>%
    group_by(weekday) %>%
    summarise(
      wasteQty = sum(wasteQty, na.rm = TRUE),
      wasteCost = round(sum(wasteCost, na.rm = TRUE), 2),
      avgWastePct = round(mean(wastePct, na.rm = TRUE), 1),
      .groups = "drop"
    )

  list(byItem = by_item, byWeekday = by_weekday)
}

#* Censored-demand-aware forecast for DAILY items + stock-out prediction for STOCK items
#* @post /forecast
function(req) {
  body <- jsonlite::fromJSON(req$postBody, simplifyDataFrame = TRUE)
  products <- as.data.frame(body$products)
  history <- as.data.frame(body$dailyMenuStats)

  daily_forecasts <- list()
  stock_forecasts <- list()

  daily_products <- products %>% filter(type == "DAILY", active == TRUE)
  for (i in seq_len(nrow(daily_products))) {
    p <- daily_products[i, ]
    ph <- history %>% filter(productId == p$id) %>% arrange(date)
    if (nrow(ph) == 0) next

    adj_demand <- mapply(adjust_censored_demand, ph$soldQty, ph$soldOutHour)
    ts_data <- ts(adj_demand, frequency = 7)

    predicted <- if (length(adj_demand) >= 14) {
      fit <- tryCatch(ets(ts_data), error = function(e) NULL)
      if (!is.null(fit)) as.numeric(forecast(fit, h = 1)$mean[1]) else mean(tail(adj_demand, 7))
    } else {
      mean(tail(adj_demand, 7))
    }

    demand_pred <- max(1, round(predicted))
    rec_prod <- max(1, round(demand_pred * 1.04))
    exp_waste <- max(0, round(rec_prod - demand_pred))

    daily_forecasts[[length(daily_forecasts) + 1]] <- list(
      productId = p$id,
      productName = p$name,
      predictedDemand = demand_pred,
      recommendedProduction = rec_prod,
      expectedWaste = exp_waste,
      censoredDays = sum(!is.na(ph$soldOutHour))
    )
  }

  stock_products <- products %>% filter(type == "STOCK", active == TRUE)
  for (i in seq_len(nrow(stock_products))) {
    p <- stock_products[i, ]
    ph <- history %>% filter(productId == p$id)
    avg_daily <- if (nrow(ph) > 0) max(0.5, mean(tail(ph$soldQty, 14))) else 5
    days_left <- round(p$stockQty / avg_daily, 1)
    reorder_qty <- if (days_left <= 4 || p$stockQty <= p$lowStockLevel) {
      max(10, round(avg_daily * 10 - p$stockQty))
    } else 0

    stock_forecasts[[length(stock_forecasts) + 1]] <- list(
      productId = p$id,
      productName = p$name,
      currentStock = p$stockQty,
      avgDailySales = round(avg_daily, 1),
      daysUntilStockOut = days_left,
      suggestedReorderQty = reorder_qty
    )
  }

  list(dailyForecasts = daily_forecasts, stockForecasts = stock_forecasts)
}
