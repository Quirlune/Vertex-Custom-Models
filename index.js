import { saveSettingsDebounced } from '../../../../script.js';
import { extension_settings } from '../../../extensions.js';

const providers = ['claude', 'openai', 'google', 'vertexai'];
const settings = { ...extension_settings.customModels };
settings.provider = { ...settings.provider };

function normalizeModels(value) {
    const lines = typeof value === 'string' ? value.split('\n') : value;
    if (!Array.isArray(lines)) return [];
    return [...new Set(lines.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean))];
}

// old popups, ancient ST
let popupCaller;
let popupType;
let popupResult;
try {
    const popup = await import('../../../popup.js');
    popupCaller = popup.callGenericPopup;
    popupType = popup.POPUP_TYPE;
    popupResult = popup.POPUP_RESULT;
} catch {
    popupCaller = (await import('../../../../script.js')).callPopup;
    popupType = {
        TEXT: 1,
    };
    popupResult = {
        AFFIRMATIVE: 1,
    };
}

for (const provider of providers) {
    const models = normalizeModels(settings.provider[provider]);
    settings.provider[provider] = models;
    // 根据 provider 名去找对应的下拉框：
    // claude     -> #model_claude_select
    // openai     -> #model_openai_select
    // google     -> #model_google_select
    // vertexai   -> #model_vertexai_select   ← 新增
    const sel = /** @type {HTMLSelectElement} */ (
        document.querySelector(`#model_${provider}_select`)
    );
    if (!sel) continue;

    const h4 = sel.parentElement.querySelector('h4');
    if (!h4) continue;

    const btn = document.createElement('div'); {
        btn.classList.add('stcm--btn');
        btn.classList.add('menu_button');
        btn.classList.add('fa-solid', 'fa-fw', 'fa-pen-to-square');
        btn.title = 'Edit custom models';
        btn.addEventListener('click', async () => {
            let inp;
            const dom = document.createElement('div'); {
                const header = document.createElement('h3'); {
                    header.textContent = `Custom Models: ${provider}`;
                    dom.append(header);
                }
                const hint = document.createElement('small'); {
                    hint.textContent = 'one model name per line';
                    dom.append(hint);
                }
                inp = document.createElement('textarea'); {
                    inp.classList.add('text_pole');
                    inp.rows = 20;
                    inp.value = models.join('\n');
                    dom.append(inp);
                }
            }
            let result;
            try {
                result = await popupCaller(dom, popupType.TEXT, null, { okButton: 'Save' });
            } catch (error) {
                // 弹窗被关闭/异常时保持现有模型列表与选择不变，避免未处理的 Promise 拒绝
                console.error('[CustomModels] Model editor failed:', error);
                return;
            }
            if (result == popupResult.AFFIRMATIVE) {
                const previous = sel.value;
                const nextModels = normalizeModels(inp.value);
                const unchanged = nextModels.length === models.length
                    && nextModels.every((name, index) => name === models[index]);
                // 内容未变化时不重建下拉项、不写设置
                if (unchanged) return;
                models.length = 0;
                for (const name of nextModels) models.push(name);
                extension_settings.customModels = settings;
                saveSettingsDebounced();
                populateOptGroup();
                if (Array.from(sel.options).some(option => option.value === previous)) {
                    sel.value = previous;
                } else {
                    sel.selectedIndex = sel.options.length ? 0 : -1;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
        });
        h4.append(btn);
    }

    const populateOptGroup = () => {
        grp.innerHTML = '';
        for (const model of models) {
            const opt = document.createElement('option'); {
                opt.value = model;
                opt.textContent = model;
                grp.append(opt);
            }
        }
    };

    const grp = document.createElement('optgroup'); {
        grp.label = 'Custom Models';
        populateOptGroup();
        sel.insertBefore(grp, sel.children[0]);
    }

    if (settings[`${provider}_model`] && models.includes(settings[`${provider}_model`])) {
        sel.value = settings[`${provider}_model`];
        sel.dispatchEvent(new Event('change', { bubbles: true }));
    }

    sel.addEventListener('change', () => {
        if (settings[`${provider}_model`] != sel.value) {
            settings[`${provider}_model`] = sel.value;
            extension_settings.customModels = settings;
            saveSettingsDebounced();
        }
    });
}
