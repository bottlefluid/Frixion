// 1.0 to 1.3 of Frixion: they came out on one day, before the first upload, so no copy of them exists. They are made from 1.4 (the first
// real one) by taking back what the Update Log says 1.4, 1.3, 1.2 and 1.1 brought.
const BACK = {
  // 1.4: title bar with Inbox and Help, pins, search, mute, Explore Servers, floating toolbar on messages
  1.3: { css: `#title-bar,#rail-explore,#mute-toggle,#pins-toggle,#search-toggle,#search-bar,.msg-hover-actions .pin-msg{display:none!important}#page-body{height:100vh}.msg-line .msg-hover-actions{position:static!important;box-shadow:none!important;border:0!important;background:none!important;padding:0!important;margin-left:4px}` },
  // 1.3: Update Log, Inter, tight spacing, the pill next to server icons, "Message #channel"
  1.2: { css: `:root{--font:'Segoe UI',Tahoma,Verdana,Arial,sans-serif!important}.nav-item[data-pane=pane-updates],.rail-item:not(.active)::before{display:none!important}.rail-item{border-radius:50%!important}.channel-row,.dm-row{padding-top:9px!important;padding-bottom:9px!important}.msg-group{padding-top:7px!important;padding-bottom:7px!important}.msg-text{font-size:16px!important;line-height:1.5!important}.side-section-label{letter-spacing:0!important}#chat-header .title{font-size:17px!important}` },
  // 1.2: reactions, the emoji picker, custom emoji
  1.1: { css: `.msg-hover-actions .react-btn,.reaction-row,#emoji-picker-btn,#emoji-picker-panel,[data-admin-pane=admin-pane-emojis],#admin-pane-emojis{display:none!important}` },
  // 1.1: Admin Panel, line icons in place of emoji
  '1.0': { css: `#open-admin-panel{display:none!important}#rail-home svg,#rail-premium svg,#open-settings-gear svg,#members-toggle svg,.hover-icon-btn svg,.perk .icon svg,.big-choice .em svg,.welcome-icon svg{display:none!important}#rail-home::after{content:"✉️";font-size:20px}#rail-premium::after{content:"⭐";font-size:20px}#open-settings-gear::after{content:"⚙️";font-size:16px}#members-toggle::after{content:"👥";font-size:16px}.hover-icon-btn.del-msg::after{content:"🗑️";font-size:14px}.perk .icon::after{content:"✨";font-size:18px}#choice-create .em::after{content:"➕";font-size:20px}#choice-join .em::after{content:"🔗";font-size:20px}.welcome-icon::after{content:"💬";font-size:44px}` },
};
export function early1(f, v) {
  const o = { ...f }, order = ['1.3', '1.2', '1.1', '1.0'], n = order.indexOf(v) + 1; o['style.css'] += order.slice(0, n).map(k => BACK[+k === 1 ? '1.0' : k].css).join('\n');
  const cut = ['1.4', '1.3', '1.2', '1.1'].slice(0, n); o['script.js'] = o['script.js'].replace(/\n  \{ v: '(1\.\d)'[\s\S]*?\n    \] \},/g, (m, w) => (cut.includes(w) ? '' : m)); o['index.html'] = o['index.html'].replace('Frixion v1.4', 'Frixion v' + v);
  if (n > 1) o['script.js'] = o['script.js'].replace(/\$\('composer-input'\)\.placeholder = [^;]+;/g, "$('composer-input').placeholder = 'Message';");
  return o;
}
