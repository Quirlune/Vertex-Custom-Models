import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const run = new Function('document', 'extension_settings', 'saveSettingsDebounced', 'popupCaller',
    source.slice(source.indexOf('const providers'), source.indexOf('// old popups')) +
    'const popupType = {}, popupResult = { AFFIRMATIVE: 1 };' + source.slice(source.indexOf('for (const provider of providers)')));

test('legacy settings, event propagation and editing the active model', async () => {
    const settings = { customModels: { provider: { openai: [' a ', '', null, 'a', 'b'], google: 42 } } };
    let click, changes = 0;
    const select = Object.assign(new EventTarget(), {
        value: 'a', children: [], parentElement: { querySelector: () => ({ append() {} }) },
        insertBefore(group) { this.group = group; },
    });
    Object.defineProperties(select, {
        options: { get: () => select.group.children },
        selectedIndex: { set: i => { select.value = select.options[i]?.value ?? ''; } },
    });
    const document = {
        querySelector: id => id === '#model_openai_select' ? select : null,
        createElement: () => ({ children: [], classList: { add() {} },
            append(child) { this.children.push(child); }, set innerHTML(_) { this.children = []; },
            addEventListener(_,fn) { click = fn; },
        }),
    };
    let input = ' b \nb\nc';
    run(document, settings, () => {}, dom => { dom.children.at(-1).value = input; return 1; });
    assert.deepEqual(select.options.map(o => o.value), ['a','b']);
    select.addEventListener('change', () => changes++);
    select.value = 'b'; select.dispatchEvent(new Event('change'));
    await click();
    assert.equal(changes, 1);
    assert.equal(select.value, 'b');
    input = 'c'; await click();
    assert.equal(changes, 2);
    assert.equal(settings.customModels.openai_model, 'c');
    assert.deepEqual(settings.customModels.provider.google, []);
});
