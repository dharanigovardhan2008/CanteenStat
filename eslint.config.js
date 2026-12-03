import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'r-analytics/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
