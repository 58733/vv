
/** [COCKPIT] Host-only plugin：无 UI，故 Client 半区为空（与其它包保持结构一致）。 */
window.__ModuleLoader__.load({
  id: '@dsh-android/cockpit-shared',
  factory: () => {
    var module = { exports: {} }; var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    const inject = []
    function apply() { /* shared state lives in the Host half */ }
    exports.apply = apply; exports.inject = inject
    return module.exports
  },
})
