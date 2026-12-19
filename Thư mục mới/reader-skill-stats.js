/* Render verified client values while retaining complete bilingual description templates. */
(() => {
    'use strict';
    const data = window.READER_SKILL_STATS;
    const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
    const vietnamese = () => document.documentElement.lang !== 'zh-CN';
    const label = (vi, zh) => vietnamese() ? vi : zh;
    let popup = null, opener = null, pinned = false, closeTimer, restoringFocus = false;
    function record(kind, name, level) {
        if (kind === 'card') {
            const card = data.cards[name];
            return card && {...card, values: card.levels[String(level)] || {}};
        }
        if (kind === 'mount') return data.mounts[name]?.[String(level)];
        return data.natures[name];
    }
    function description(kind, name, level) {
        const item = record(kind, name, level);
        if (!item) return '';
        const template = vietnamese() ? window.viText(item.template) : item.template;
        return template.replace(/\[([^\]]+)\]/g, (token, expression) => {
            if (Object.prototype.hasOwnProperty.call(item.values, expression)) {
                const value = String(item.values[expression]);
                // Numbers worked out from base values are marked here and become hoverable after escaping.
                return kind === 'card' && item.calc?.formulas[expression] ? `\u0001${expression}\u0002${value}\u0003` : value;
            }
            if (/^P\d+$/.test(expression)) return vietnamese() ? `${token} (chưa có số liệu)` : `${token}（暂无数据）`;
            return token;
        });
    }
    const valueMarks = html => html.replace(/\u0001(P\d+)\u0002([^\u0001-\u0003]*)\u0003/g,
        (match, key, value) => `<span class="reader-stat-value" tabindex="0" data-stat-param="${key}" aria-describedby="reader-formula-tip">${value}</span>`);
    function stateLinks(text, item) {
        const names = new Map();
        const linked = new Set();
        for (const id of item.state_refs || []) {
            const state = data.states[id];
            if (!state) continue;
            const aliases = vietnamese() ? [state.vi_name, window.viText(state.name).trim()] : [state.name];
            for (const alias of aliases) {
                const key = alias.toLocaleLowerCase();
                if (!key) continue;
                // Ambiguous translated names must not point at an arbitrary state.
                names.set(key, names.has(key) && names.get(key) !== id ? null : id);
            }
        }
        const aliases = [...names.keys()].filter(name => names.get(name))
            .sort((a, b) => b.length - a.length || a.localeCompare(b));
        if (!aliases.length) return {html: escape(text), missing: item.state_refs || []};
        const pattern = aliases.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
        const matches = new RegExp(pattern, 'giu');
        let output = '', start = 0;
        for (const match of text.matchAll(matches)) {
            const end = match.index + match[0].length;
            // A Vietnamese word can also be a substring of a different word.
            if (vietnamese() && (/[\p{L}\p{N}_]/u.test(text[match.index - 1] || '')
                || /[\p{L}\p{N}_]/u.test(text[end] || ''))) continue;
            const id = names.get(match[0].toLocaleLowerCase());
            output += escape(text.slice(start, match.index))
                + stateButtonHtml(id, match[0]);
            linked.add(id);
            start = end;
        }
        return {html: output + escape(text.slice(start)), missing: (item.state_refs || []).filter(id => !linked.has(id))};
    }
    function stateButtonHtml(id, text) {
        return `<button type="button" class="reader-state-link" data-reader-state="${escape(id)}" aria-haspopup="dialog" aria-expanded="false">${escape(text)}</button>`;
    }
    function relatedStates(kind, name, level, ids) {
        const interactions = (record(kind, name, level)?.nature_interactions || []).filter(id => data.states[id]);
        if (!ids.length && !interactions.length) return '';
        return `<span class="reader-state-related" data-no-translate data-stat-kind="${kind}" data-stat-name="${escape(name)}" data-stat-level="${Number(level) || 0}">`
            + (ids.length ? label('Trạng thái liên quan: ', '相关状态：')
                + ids.map(id => stateButtonHtml(id, vietnamese() ? data.states[id].vi_name : data.states[id].name)).join(' · ') : '')
            + (interactions.length ? (ids.length ? '<br>' : '') + '<span class="reader-nature-interaction">'
                + label('Tương tác thiên tính (chỉ khi pet có thiên tính này): ', '天性联动（仅在宠物拥有该天性时）：')
                + interactions.map(id => stateButtonHtml(id, vietnamese() ? data.states[id].vi_name : data.states[id].name)).join(' · ')
                + '</span>' : '')
            + '</span>';
    }
    function html(kind, name, level, fallback) {
        hideState();
        const item = record(kind, name, level);
        if (!item || !item.template) return fallback || '';
        const content = stateLinks(description(kind, name, level), item);
        return `<span class="reader-stat-text" data-no-translate data-stat-kind="${kind}" data-stat-name="${escape(name)}" data-stat-level="${Number(level) || 0}">${valueMarks(content.html)}</span>`
            + relatedStates(kind, name, level, content.missing);
    }
    window.readerCardDescription = (name, level, fallback) => html('card', name, level, fallback);
    window.readerNatureDescription = (name, fallback, showLevel = false) => {
        const level = data.natures[name]?.max_level;
        const note = showLevel && level > 0
            ? `<small style="display:block;margin-top:6px;color:#aaa">Lv.${level} MAX</small>` : '';
        return html('nature', name, 0, fallback) + note;
    };
    // Mount traits use the fixed strength assigned to that mount, not a pet's gene level.
    window.readerMountDescription = (name, strength, fallback) => html('mount', name, strength, fallback);

    function sourceLink(kind, name, text = name) {
        const file = kind === 'card' ? 'skillcard_public.html#card=' : 'dingzhi_public.html#nature=';
        return `<a href="${file}${encodeURIComponent(name)}" target="_blank" rel="noopener" data-reader-source-kind="${kind}" data-reader-source-name="${escape(name)}">${escape(vietnamese() ? window.viText(text).trim() : text)}</a>`;
    }
    function sourceMethod(method) {
        const text = {copy: label('Sao chép / nhận hiệu ứng', '复制／获得'),
                      transfer: label('Chuyển / chiếm trạng thái', '转移／抢夺'),
                      summon: label('Qua thú triệu hồi', '通过召唤单位')}[method];
        return text ? `<span class="reader-source-method">${text}</span>` : '';
    }
    function sourcesHtml(state) {
        const sources = state.sources || {cards: [], natures: []};
        let html = `<section class="reader-state-sources"><h4>${label('Nguồn tạo hiệu ứng', '状态来源')}</h4>`;
        if (!sources.cards.length && !sources.natures.length) {
            return html + `<p class="reader-state-note">${label('Chưa xác định được nguồn tạo hiệu ứng từ mô tả hiện có.', '尚未从现有说明中确定状态来源。')}</p></section>`;
        }
        if (sources.cards.length) {
            html += `<h5>${label('Thẻ kỹ năng', '技能卡')} (${sources.cards.length})</h5><ul>`;
            for (const card of sources.cards) {
                const variants = card.names.filter(name => name !== card.name);
                html += '<li>' + sourceLink('card', card.name, card.skill) + sourceMethod(card.method);
                if (variants.length) {
                    html += `<details class="reader-source-variants"><summary>${label('Biến thể', '变体')} (${variants.length})</summary><div>`
                        + variants.map(name => sourceLink('card', name)).join(' · ') + '</div></details>';
                }
                html += '</li>';
            }
            html += '</ul>';
        }
        if (sources.natures.length) {
            html += `<h5>${label('Thiên tính', '天性')} (${sources.natures.length})</h5><ul>`
                + sources.natures.map(nature => '<li>' + sourceLink('nature', nature.name)
                    + sourceMethod(nature.method) + '</li>').join('') + '</ul>';
        }
        return html + `<p class="reader-state-note">${label('Xem mô tả nguồn để biết điều kiện, xác suất và mục tiêu nhận hiệu ứng.', '条件、概率和作用目标请查看来源说明。')}</p></section>`;
    }
    function stateDetails(button) {
        const state = data.states[button.dataset.readerState];
        if (!state) return null;
        const source = button.closest('.reader-stat-text,.reader-state-related');
        const context = source && record(source.dataset.statKind, source.dataset.statName, source.dataset.statLevel);
        // Only the exact same state has a proven power in this context. Another state
        // named in that description may be created with a completely different power.
        const values = context?.state_id === state.id ? context.values : state.values;
        const translated = state.vi_template && !/[\u3400-\u9fff]/.test(state.vi_template)
            ? state.vi_template : window.viText(state.template);
        let text = vietnamese() ? translated : state.template;
        let variable = false;
        text = text.replace(/\[([^\]]+)\]/g, (token, expression) => {
            if (Object.prototype.hasOwnProperty.call(values, expression)) return String(values[expression]);
            if (/PW|^P\d+/.test(expression)) {variable = true; return '?';}
            return token;
        });
        if (!text || text === '--') text = label('Chưa có mô tả riêng trong dữ liệu game.', '游戏数据暂无独立说明。');
        return {state, name: vietnamese() ? state.vi_name : state.name,
                type: ({buff: label('Có lợi', '增益'), debuff: label('Bất lợi', '减益'),
                        special: label('Đặc biệt', '特殊')})[state.type], text, variable};
    }
    function hideState(restore = false) {
        clearTimeout(closeTimer);
        const wasVisible = popup && !popup.hidden;
        if (popup) popup.hidden = true;
        pinned = false;
        const previous = opener;
        opener = null;
        if (previous) {
            previous.setAttribute('aria-expanded', 'false');
            previous.removeAttribute('aria-controls');
            if (restore && previous.isConnected) {
                restoringFocus = true;
                previous.focus({preventScroll: true});
                restoringFocus = false;
            }
        }
        if (wasVisible) window.dispatchEvent(new Event('reader-state-hide'));
    }
    function showState(button, pin = false) {
        const detail = stateDetails(button);
        if (!detail) return;
        clearTimeout(closeTimer);
        if (opener !== button) {hideState(); opener = button;}
        pinned = pinned || pin;
        if (!popup) {
            popup = document.createElement('section');
            popup.id = 'reader-state-popup';
            popup.className = 'reader-state-popup';
            popup.dataset.noTranslate = '';
            popup.setAttribute('role', 'dialog');
            popup.setAttribute('aria-labelledby', 'reader-state-title');
            popup.addEventListener('mouseenter', () => clearTimeout(closeTimer));
            popup.addEventListener('mouseleave', scheduleClose);
            document.body.append(popup);
        }
        popup.dataset.preview = button.closest('#reader-preview') ? 'true' : 'false';
        popup.innerHTML = `<button type="button" class="reader-state-close" aria-label="${label('Đóng giải thích', '关闭说明')}">×</button>`
            + `<h3 id="reader-state-title">${escape(detail.name)}</h3>`
            + `<div class="reader-state-type">${detail.type}</div><p>${escape(detail.text)}</p>`
            + (detail.variable ? `<p class="reader-state-note reader-state-variable">${label('Chỉ số ? thay đổi theo nguồn tạo hiệu ứng; chưa xác định được giá trị trong trường hợp này.', '标记为 ? 的数值取决于状态来源，当前无法确定。')}</p>` : '')
            + sourcesHtml(detail.state);
        popup.querySelector('.reader-state-close').addEventListener('click', () => hideState(true));
        popup.hidden = false;
        button.setAttribute('aria-expanded', 'true');
        button.setAttribute('aria-controls', popup.id);
        const rect = button.getBoundingClientRect(), box = popup.getBoundingClientRect();
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - box.width - 8));
        const below = rect.bottom + 6;
        const top = below + box.height <= window.innerHeight - 8 ? below : rect.top - box.height - 6;
        popup.style.left = left + 'px';
        popup.style.top = Math.max(8, Math.min(top, window.innerHeight - box.height - 8)) + 'px';
        if (pin) popup.querySelector('.reader-state-close').focus({preventScroll: true});
    }
    function scheduleClose() {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => {
            if (!pinned && !popup?.contains(document.activeElement) && document.activeElement !== opener) hideState();
        }, 180);
    }
    const stateButton = target => target instanceof Element ? target.closest('[data-reader-state]') : null;
    document.addEventListener('mouseover', event => {
        const button = stateButton(event.target);
        if (button && !button.contains(event.relatedTarget)) showState(button);
    });
    document.addEventListener('mouseout', event => {
        const button = stateButton(event.target);
        if (button && !button.contains(event.relatedTarget)) scheduleClose();
    });
    document.addEventListener('focusin', event => {
        const button = stateButton(event.target);
        if (button && !restoringFocus) showState(button);
    });
    document.addEventListener('focusout', event => {
        if (stateButton(event.target) || popup?.contains(event.target)) scheduleClose();
    });
    document.addEventListener('click', event => {
        const button = stateButton(event.target);
        if (button) {showState(button, true); return;}
        if (!popup?.contains(event.target)) hideState();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && popup && !popup.hidden) {event.preventDefault(); hideState(true);}
    });
    window.addEventListener('scroll', event => {if (!popup?.contains(event.target)) hideState();}, true);
    window.addEventListener('resize', () => hideState());
    window.addEventListener('reader-preview-hide', () => {if (popup?.dataset.preview === 'true') hideState();});
    window.addEventListener('vi-language-change', () => {
        hideState();
        for (const element of document.querySelectorAll('.reader-stat-text')) {
            const {statKind: kind, statName: name, statLevel: level} = element.dataset;
            const content = stateLinks(description(kind, name, level), record(kind, name, level));
            element.innerHTML = valueMarks(content.html);
            if (element.nextElementSibling?.classList.contains('reader-state-related')) element.nextElementSibling.remove();
            element.insertAdjacentHTML('afterend', relatedStates(kind, name, level, content.missing));
        }
    });
    // Card numbers: hovering or focusing one shows the client formula, the base values at that level
    // and the untruncated result. Nothing is evaluated here; every number comes from the build.
    const BASES = {
        '数据': ['Hệ số hạng thẻ', '数据'], '数据变量': ['Hệ số theo cấp', '数据变量'],
        '单体攻击力': ['Công đơn thể', '单体攻击力'], '单体攻击力变量': ['Công đơn thể theo cấp', '单体攻击力变量'],
        '多体攻击力': ['Công đa thể', '多体攻击力'], '多体攻击力变量': ['Công đa thể theo cấp', '多体攻击力变量'],
        '全体攻击力': ['Công toàn thể', '全体攻击力'], '全体攻击力变量': ['Công toàn thể theo cấp', '全体攻击力变量'],
        '防御基础量': ['Thủ cơ bản', '防御基础量'], '防御基础量变量': ['Thủ cơ bản theo cấp', '防御基础量变量'],
        '治疗基础量': ['Hồi phục cơ bản', '治疗基础量'], '治疗基础量变量': ['Hồi phục cơ bản theo cấp', '治疗基础量变量'],
        '百分比基础量': ['Tỷ lệ cơ bản', '百分比基础量'], '百分比基础量变量': ['Tỷ lệ cơ bản theo cấp', '百分比基础量变量']};
    const baseName = name => label(...(BASES[name] || [name, name]));
    const OPERATORS = {'*': ' × ', '/': ' ÷ ', '+': ' + ', '-': ' − ', '(': '(', ')': ')'};
    const number = value => {
        const text = String(Math.round(value * 10000) / 10000);
        return vietnamese() ? text.replace('.', ',') : text;
    };
    let formulaTip = null;
    function formulaHtml(value) {
        const source = value.closest('.reader-stat-text');
        const card = source && data.cards[source.dataset.statName];
        const key = value.dataset.statParam, level = String(Number(source?.dataset.statLevel) || 0);
        const tokens = card?.calc?.formulas[key], detail = card?.calc?.levels[level];
        if (!tokens || !detail) return '';
        const shown = card.levels[level][key], raw = detail.raw[key];
        const formula = tokens.map(([kind, text]) => kind === 'b' ? `<b>${escape(baseName(text))}</b>`
            : escape(kind === 'o' ? OPERATORS[text] : number(Number(text)))).join('');
        const filled = tokens.map(([kind, text]) => escape(kind === 'b' ? number(detail.bases[text])
            : kind === 'o' ? OPERATORS[text] : number(Number(text)))).join('');
        const used = [...new Set(tokens.filter(([kind]) => kind === 'b').map(([, text]) => text))];
        const edge = Math.trunc(Math.round(raw * 10000) / 10000) !== shown;
        return `<div class="reader-formula-head">${key} · Lv.${level} · ${label('thẻ hạng', '品级')} ${escape(card.calc.rarity)}</div>`
            + `<div class="reader-formula-label">${label('Công thức', '公式')}</div><div class="reader-formula-line">${formula}</div>`
            + `<div class="reader-formula-label">${label('Giá trị nền ở', '基础值') + ' Lv.' + level}</div><ul class="reader-formula-bases">`
            + used.map(name => `<li>${escape(baseName(name))} = <b>${escape(number(detail.bases[name]))}</b></li>`).join('') + '</ul>'
            + `<div class="reader-formula-label">${label('Kết quả', '结果')}</div><div class="reader-formula-line">${filled} = ${escape(number(raw))} → <b class="reader-formula-result">${shown}</b></div>`
            // Only the float edge cases need a word: the shown number sits below the rounded result.
            + (edge ? `<p class="reader-formula-note">${label(`Trong client, phép tính dấu phẩy động cho kết quả nhỏ hơn ${number(raw)} một chút, nên bị cắt còn ${shown}.`, `客户端浮点运算结果略小于 ${number(raw)}，取整后为 ${shown}。`)}</p>` : '');
    }
    function showFormula(value) {
        const content = formulaHtml(value);
        if (!content) return;
        if (!formulaTip) {
            formulaTip = document.createElement('div');
            formulaTip.id = 'reader-formula-tip';
            formulaTip.className = 'reader-formula-tip';
            formulaTip.dataset.noTranslate = '';
            formulaTip.setAttribute('role', 'tooltip');
            document.body.append(formulaTip);
        }
        formulaTip.innerHTML = content;
        formulaTip.hidden = false;
        const rect = value.getBoundingClientRect(), box = formulaTip.getBoundingClientRect();
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - box.width - 8));
        const below = rect.bottom + 6;
        const top = below + box.height <= window.innerHeight - 8 ? below : rect.top - box.height - 6;
        formulaTip.style.left = left + 'px';
        formulaTip.style.top = Math.max(8, top) + 'px';
    }
    const hideFormula = () => {if (formulaTip) formulaTip.hidden = true;};
    const formulaValue = target => target instanceof Element ? target.closest('.reader-stat-value') : null;
    document.addEventListener('mouseover', event => {
        const value = formulaValue(event.target);
        if (value && !value.contains(event.relatedTarget)) showFormula(value);
    });
    document.addEventListener('mouseout', event => {
        const value = formulaValue(event.target);
        if (value && !value.contains(event.relatedTarget)) hideFormula();
    });
    document.addEventListener('focusin', event => {const value = formulaValue(event.target); if (value) showFormula(value);});
    document.addEventListener('focusout', event => {if (formulaValue(event.target)) hideFormula();});
    document.addEventListener('keydown', event => {if (event.key === 'Escape') hideFormula();});
    window.addEventListener('scroll', hideFormula, true);
    window.addEventListener('vi-language-change', hideFormula);
    window.addEventListener('reader-preview-hide', hideFormula);
    const style = document.createElement('style');
    style.textContent = '.reader-stat-value{border-bottom:1px dotted #e0c060;cursor:help;border-radius:2px}.reader-stat-value:hover,.reader-stat-value:focus-visible{color:#ffd700;border-bottom-style:solid;outline:none;background:#ffd70018}.reader-formula-tip{position:fixed;z-index:1200;width:400px;max-width:calc(100vw - 16px);box-sizing:border-box;background:#161d30;color:#e8edf9;border:1px solid #8a7a3c;border-radius:12px;padding:12px 14px;box-shadow:0 10px 30px #000a;font:13px/1.55 Arial,sans-serif;pointer-events:none}.reader-formula-tip[hidden]{display:none}.reader-formula-head{color:#ffd700;font-weight:bold;font-size:14px}.reader-formula-label{color:#8cf;font-size:11px;margin-top:8px}.reader-formula-line b{color:#fff}.reader-formula-result{color:#0f8!important;font-size:14px}.reader-formula-bases{list-style:none;margin:2px 0 0;padding:0}.reader-formula-bases b{color:#fff}.reader-formula-note{margin:8px 0 0;color:#aab5c9;font-size:11px}' + '.reader-state-related{display:block;margin-top:6px;color:#aab5c9;font-size:12px}.reader-state-link{display:inline;background:none;border:0;border-bottom:1px dotted #8cc8ff;border-radius:0;padding:0;color:#9cd5ff;font:inherit;line-height:inherit;cursor:help;text-align:inherit}.reader-state-link:hover,.reader-state-link:focus-visible{color:#fff;border-bottom-style:solid;outline:2px solid #8cc8ff;outline-offset:2px}.reader-state-popup{box-sizing:border-box;position:fixed;z-index:1100;width:380px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:#161d30;color:#e8edf9;border:1px solid #596680;border-radius:12px;padding:16px;box-shadow:0 10px 30px #000a;font:13px/1.6 Arial,sans-serif}.reader-state-popup[hidden]{display:none}.reader-state-popup h3{font-size:16px;color:#ffd700;margin:0 28px 4px 0}.reader-state-popup p{margin:8px 0 0;white-space:pre-wrap}.reader-state-type{color:#aab5c9;font-size:12px}.reader-state-popup .reader-state-note{color:#c4ac83;font-size:12px}.reader-state-sources{margin-top:12px;padding-top:10px;border-top:1px solid #39465f}.reader-state-sources h4{margin:0 0 8px;font-size:13px;color:#e8edf9}.reader-state-sources h5{margin:8px 0 4px;font-size:12px;color:#aab5c9}.reader-state-sources ul{list-style:none;padding:0;margin:0}.reader-state-sources li{margin:6px 0}.reader-state-sources a{color:#9cd5ff;text-underline-offset:3px;overflow-wrap:anywhere}.reader-state-sources a:focus-visible{outline:2px solid #8cc8ff;outline-offset:2px}.reader-source-method{display:inline-block;margin-left:6px;font-size:11px;color:#c4ac83}.reader-source-variants{margin:3px 0 0 10px;font-size:12px}.reader-source-variants summary{cursor:pointer;color:#aab5c9}.reader-source-variants div{padding:4px 0 2px}.reader-state-close{position:absolute;top:8px;right:8px;width:28px;height:28px;border:1px solid #596680;border-radius:6px;background:#202a44;color:#fff;font-size:20px;cursor:pointer}';
    document.head.append(style);
})();
