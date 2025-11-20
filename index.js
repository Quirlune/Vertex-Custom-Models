import { saveSettingsDebounced } from '../../../../script.js';
import { extension_settings } from '../../../extensions.js';

const settings = {
    provider: {
        claude: [],
        openai: [],
        google: [],
        vertexai: [],
    },
    openai_model: undefined,
    claude_model: undefined,
    google_model: undefined,
    vertexai_model: undefined,
};

Object.assign(settings, extension_settings.customModels ?? {});

// 兼容老版本：之前没有 google / vertexai 字段的情况
if (!settings.provider) {
    settings.provider = {
        claude: [],
        openai: [],
        google: [],
        vertexai: [],
    };
}
if (!settings.provider.claude) settings.provider.claude = [];
if (!settings.provider.openai) settings.provider.openai = [];
if (!settings.provider.google) settings.provider.google = [];
if (!settings.provider.vertexai) settings.provider.vertexai = [];
if (!('google_model' in settings)) settings.google_model = undefined;
if (!('vertexai_model' in settings)) settings.vertexai_model = undefined;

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

for (const [provider, models] of Object.entries(settings.provider)) {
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
            const prom = popupCaller(dom, popupType.TEXT, null, { okButton: 'Save' });
            const result = await prom;
            if (result == popupResult.AFFIRMATIVE) {
                // 清空原数组，保持引用不变
                while (models.pop());
                models.push(...inp.value.split('\n').filter(it => it.length));
                extension_settings.customModels = settings;
                saveSettingsDebounced();
                populateOptGroup();
                if (settings[`${provider}_model`] && models.includes(settings[`${provider}_model`])) {
                    sel.value = settings[`${provider}_model`];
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

    sel.addEventListener('change', (evt) => {
        evt.stopImmediatePropagation();
        if (settings[`${provider}_model`] != sel.value) {
            settings[`${provider}_model`] = sel.value;
            extension_settings.customModels = settings;
            saveSettingsDebounced();
        }
    });
}
