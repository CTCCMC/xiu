// Web preview only: native modules without web support render as nothing.
const React = require('react');
const { View } = require('react-native');
const Noop = React.forwardRef((props, ref) => React.createElement(View, { ref, style: [{ backgroundColor: '#dfe7d6', alignItems: 'center', justifyContent: 'center' }, props.style] }, props.children));
const fn = () => {};
const asyncFn = async () => ({});
module.exports = new Proxy({ __esModule: true, default: Noop }, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'then') return undefined;
    if (typeof k === 'string' && /^[A-Z]/.test(k)) return Noop;
    if (typeof k === 'string' && /^use[A-Z]/.test(k)) return () => ({});
    return asyncFn;
  },
});
