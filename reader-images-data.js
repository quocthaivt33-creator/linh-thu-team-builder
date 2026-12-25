/* Native portraits, card artwork, nature and item icons; display only, never modifies DATA. */
(() => {
    'use strict';
    const images = window.READER_IMAGES || {models: {}, pets: {}, mounts: {}, cards: {}};
    const escape = text => String(text || '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
    window.readerPetImage = (name, model) => images.models[model || images.pets[name]]?.src || '';
    window.readerImageHtml = function (src, label, className = '') {
        if (!src) return '';
        return `<button type="button" class="reader-image-button ${escape(className)}" data-reader-image="${escape(src)}" aria-label="Xem ảnh ${escape(label)}"><img src="${escape(src)}" alt="${escape(label)}" loading="lazy" decoding="async"></button>`;
    };
    window.readerPetListImage = name => {
        const src = window.readerPetImage(name) || images.models[images.mounts[name]?.[0]?.model]?.src;
        return src ? `<img class="reader-list-image" src="${escape(src)}" alt="" loading="lazy" decoding="async">` : '';
    };
    window.readerCardListImage = icon => {
        const src = images.cards[icon]?.src;
        return src ? `<img class="reader-list-image reader-list-card" src="${escape(src)}" alt="" loading="lazy" decoding="async">` : '';
    };
    window.readerMonsterIcon = (name, race, model) => {
        const src = (model && model !== '--' && images.models[model]?.src)
            || images.models[images.pets[race]]?.src
            || images.models[images.pets[name]]?.src
            || images.models[name]?.src
            || images.models[race]?.src
            || '';
        if (src) {
            return `<button type="button" class="reader-monster-icon-btn" data-reader-image="${escape(src)}" aria-label="Xem ảnh ${escape(name)}"><img class="reader-monster-icon" src="${escape(src)}" alt="" loading="lazy" decoding="async"></button>`;
        }
        return '<span class="reader-monster-icon reader-monster-none" title="Chưa có ảnh trong dữ liệu game"></span>';
    };
    const natureMissing = new Set(images.nature_missing || []);
    const natureImage = name => (images.nature_icons || {})[(images.natures || {})[name]];
    window.readerNatureIcon = name => {
        const image = natureImage(name);
        if (image) {
            return `<img class="reader-nature-icon" src="${escape(image.src)}" alt="" width="${image.width}" height="${image.height}" loading="lazy" decoding="async">`;
        }
        return natureMissing.has(name)
            ? '<span class="reader-nature-icon reader-nature-none" title="Chưa có biểu tượng trong dữ liệu game"></span>' : '';
    };
    window.readerNatureArt = name => {
        const image = natureImage(name);
        if (image) return window.readerImageHtml(image.src, name, 'reader-nature-art');
        return natureMissing.has(name)
            ? '<span class="reader-image-missing reader-nature-art-missing">Chưa có biểu tượng trong dữ liệu game.</span>' : '';
    };
    const itemImages = window.READER_ITEM_IMAGES || {ids: {}, names: {}, icons: {}};
    // Items in item_guide are joined by ITEM_TABLE ID; names elsewhere by their single ITEM_TABLE row.
    window.readerItemIcon = (name, id, size = '') => {
        const key = id != null ? itemImages.ids[id] : itemImages.names[name];
        const image = itemImages.icons[key];
        return image ? `<img class="reader-item-icon ${escape(size)}" src="${escape(image.src)}" alt="" width="${image.width}" height="${image.height}" data-reader-item-icon="${escape(id != null ? '#' + id : name)}" loading="lazy" decoding="async">` : '';
    };
    window.readerItemHead = (name, id) => {
        const icon = window.readerItemIcon(name, id) || '<span class="reader-item-icon reader-item-blank"></span>';
        return `<span class="reader-item-head" data-reader-item="${escape(id != null ? '#' + id : name)}">${icon}<span>${name}</span></span>`;
    };
    // Card names (pet page) and pet names (nature page) link to their own page;
    // hovering or focusing one shows a preview built from that page's data.
    const cardData = window.READER_CARD_DATA || {};
    const RARITY_COLORS = {E: '#666', D: '#0a0', C: '#08f', B: '#808', A: '#f80', S: '#f00', SS: '#ffd700'};
    window.readerCardChip = name => `<a class="card-chip reader-card-link" href="skillcard_public.html#card=${encodeURIComponent(name)}" target="_blank" rel="noopener" data-reader-card="${escape(name)}" aria-describedby="reader-preview">${name}</a>`;
    const petData = window.READER_PET_DATA || {};
    window.readerPetLink = (name, icon = false, label = name) => {
        if (!petData[name]) return escape(label);
        const src = icon && window.readerPetImage(name);
        const portrait = !icon ? '' : src
            ? `<img class="reader-pet-reference-icon" src="${escape(src)}" alt="" loading="lazy" decoding="async">`
            : '<span class="reader-pet-reference-icon reader-pet-icon-missing" title="Chưa có ảnh trong dữ liệu game" aria-hidden="true"></span>';
        return `<a class="reader-pet-link${icon ? ' reader-pet-reference' : ''}" href="petsinfo_public_2.html#pet=${encodeURIComponent(name)}" target="_blank" rel="noopener" data-reader-pet="${escape(name)}" aria-describedby="reader-preview">${portrait}${icon ? '<span>' + escape(label) + '</span>' : escape(label)}</a>`;
    };
    const petNames = Object.keys(petData).sort((a, b) => b.length - a.length || a.localeCompare(b));
    const regexEscape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const petPattern = petNames.length ? new RegExp(petNames.map(regexEscape).join('|'), 'gu') : null;
    const petAliases = new Map();
    petNames.forEach(name => {
        for (const alias of [name, window.viText(name).trim()]) {
            const key = alias.toLocaleLowerCase();
            if (key) petAliases.set(key, petAliases.has(key) && petAliases.get(key) !== name ? null : name);
        }
    });
    // Only names actually mentioned in the source description may become links. Match the
    // complete translated name too, preserving the verified sentence and all skill values.
    function petMentionLinks(html, source) {
        if (!petPattern) return html;
        const mentioned = new Set(Array.from(source.matchAll(petPattern), match => match[0]));
        const aliases = [...petAliases.keys()].filter(alias => mentioned.has(petAliases.get(alias)))
            .sort((a, b) => b.length - a.length || a.localeCompare(b));
        if (!aliases.length) return html;
        const matches = new RegExp(aliases.map(regexEscape).join('|'), 'giu');
        const template = document.createElement('template');
        template.innerHTML = html;
        const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.parentElement?.closest('a,button,code,pre,script,style,.pw-val')) nodes.push(node);
        }
        for (const node of nodes) {
            const text = node.data, fragment = document.createDocumentFragment();
            let start = 0;
            for (const match of text.matchAll(matches)) {
                const end = match.index + match[0].length;
                if (!/[\u3400-\u9fff]/.test(match[0]) && (/[\p{L}\p{N}_]/u.test(text[match.index - 1] || '')
                    || /[\p{L}\p{N}_]/u.test(text[end] || ''))) continue;
                fragment.append(document.createTextNode(text.slice(start, match.index)));
                const link = document.createElement('template');
                link.innerHTML = window.readerPetLink(petAliases.get(match[0].toLocaleLowerCase()), true, match[0]);
                fragment.append(link.content);
                start = end;
            }
            if (start) {
                fragment.append(document.createTextNode(text.slice(start)));
                node.replaceWith(fragment);
            }
        }
        return template.innerHTML;
    }
    window.readerCardPetDescription = (name, level, fallback) => petMentionLinks(
        window.readerCardDescription(name, level, fallback), window.READER_SKILL_STATS?.cards[name]?.template || fallback || '');
    // reader-skill-stats refreshes the bilingual sentence first; then restore pet links.
    window.addEventListener('vi-language-change', () => {
        const element = document.querySelector('#cardDesc .reader-stat-text');
        if (element) element.innerHTML = petMentionLinks(element.innerHTML,
            window.READER_SKILL_STATS?.cards[element.dataset.statName]?.template || '');
    });
    const PET_STATS = ['种族HP', '种族SP', '种族PP', '光攻', '光防', '暗攻', '暗防', '暴击率'];
    // Same expression as calcStat() on the pet page (self attribute 0), so values match it exactly.
    function petStat(stat, raceValue, level) {
        const rv = parseFloat(raceValue) || 0;
        const sa = 0;
        switch (stat) {
            case '种族HP': return (rv / 8 * (100 + sa) / 100 + 8) * (level + 4) + 20;
            case '种族SP': return (rv / 25 * (100 + sa) / 100 + 2) * (level + 5) + 10;
            case '种族PP': return (rv / 50 * (100 + sa) / 100 + 0.2) * (level + 12) + 40;
            case '光攻': case '光防': case '暗攻': case '暗防': return (rv / 25 * (100 + sa) / 100 + 2) * (level + 4) + 5;
            default: return rv;
        }
    }
    // Values the pet page shows at its default setting (max level).
    window.readerPetStats = name => {
        const pet = petData[name];
        return Object.fromEntries(PET_STATS.map(stat => [stat, stat === '暴击率'
            ? Math.floor(parseFloat(pet.info[stat]) || 0) : Math.floor(petStat(stat, pet.info[stat], pet.level))]));
    };
    function petPopupHtml(name, pet) {
        const src = window.readerPetImage(name);
        const stats = window.readerPetStats(name);
        const line = (label, value) => `<div><span>${label}</span> <b>${escape(value || '--')}</b></div>`;
        return '<div class="reader-card-popup-head">'
            + (src ? `<img class="reader-pet-popup-art" src="${escape(src)}" alt="" decoding="async">`
                   : '<span class="reader-image-missing">Chưa có ảnh trong dữ liệu game.</span>')
            + `<div class="reader-card-popup-title"><div><b class="reader-card-popup-name">${escape(name)}</b>`
            + (pet.gen ? `<span class="reader-pet-gen">${escape(pet.gen)}</span>` : '') + '</div>'
            + `<div class="reader-card-popup-skill">${line('遗传', pet.info['遗传'])}${line('基本属性', pet.info['基本属性'])}`
            + `${line('普攻施展方式', pet.info['普攻施展方式'])}</div>`
            // The pet list's "N位+M性": counted gene slots and natures, labelled word by word.
            + `<div class="reader-card-popup-skill">${line('天性', String(pet.natures))}${line('等位', String(pet.slots))}</div></div></div>`
            + `<div class="reader-card-popup-label" style="margin-top:10px">基础信息 · Lv.${escape(pet.level)}</div>`
            + '<div class="reader-card-stats reader-pet-stats">'
            + PET_STATS.map(stat => `<div class="reader-card-stat"><span>${stat}</span><b>${stats[stat]}</b></div>`).join('')
            + '</div><div class="reader-card-popup-hint" data-no-translate>Bấm để mở trang pet</div>';
    }
    const previews = {readerCard: {data: cardData, html: (name, card) => cardPopupHtml(name, card)},
                      readerPet: {data: petData, html: petPopupHtml}};
    let cardPopup = null;
    let previewOpener = null;
    let previewHideTimer;
    function schedulePreviewHide() {
        clearTimeout(previewHideTimer);
        previewHideTimer = setTimeout(() => {
            if (cardPopup?.matches(':hover') || cardPopup?.contains(document.activeElement)
                || previewOpener?.matches(':hover')
                || document.querySelector('#reader-state-popup[data-preview="true"]:not([hidden])')) return;
            window.readerHidePreview();
        }, 220);
    }
    function cardPopupHtml(name, card) {
        const art = images.cards[card.icon];
        const stat = (label, value) => `<div class="reader-card-stat"><span>${label}</span><b>${escape(value)}</b></div>`;
        const cooldown = parseInt(card.cooldown, 10) > 0 ? parseInt(card.cooldown, 10) - 1 : '-';
        const cost = card.cost ? (parseFloat(card.cost) / 2).toFixed(1) : '-';
        const effects = Object.entries(card.side_effects || {}).map(([k, v]) =>
            `<span class="reader-card-effect"><span>${escape(k)}</span>: ${parseFloat(v) > 0 ? '+' : ''}${escape(v)}</span>`).join('');
        // Labels and values stay in separate elements, as on the card page, so each is translated whole.
        const attr = (label, value) => `<span><span>${label}</span> <b>${escape(value)}</b></span>`;
        const attrs = [card.cast_type && attr('施展类型:', card.cast_type),
                       card.attack_attr && attr('攻击属性:', card.attack_attr)].filter(Boolean).join('');
        // Card numbers from the game tables (card-ids.js), as on the card page: số hiệu in the card album · item ID.
        const [no, id] = (window.READER_CARD_IDS && window.READER_CARD_IDS[name]) || [null, null];
        const ids = (no == null ? '' : `<span>编号</span> <b>${escape(String(no))}</b>`)
            + (no != null && id != null ? '<i>·</i>' : '') + (id == null ? '' : `ID <b>${escape(String(id))}</b>`);
        return `<div class="reader-card-popup-head">`
            + (art ? `<img src="${escape(art.src)}" alt="" decoding="async">`
                   : '<span class="reader-image-missing">Chưa có ảnh thẻ trong dữ liệu game.</span>')
            + `<div class="reader-card-popup-title"><div><b class="reader-card-popup-name">${escape(card.name || name)}</b>`
            + `<span class="reader-card-rarity" style="background:${RARITY_COLORS[card.rarity] || '#666'}">${escape(card.rarity || '-')}</span></div>`
            + (ids ? `<div class="reader-card-popup-ids">${ids}</div>` : '')
            + `<div class="reader-card-popup-skill"><span>技能:</span> <b>${escape(card.skill || '-')}</b></div>`
            + (attrs ? `<div class="reader-card-popup-attrs">${attrs}</div>` : '') + '</div></div>'
            + `<div class="reader-card-popup-desc"><div class="reader-card-popup-label"><span>效果说明</span> · Lv.1</div><p>${window.readerCardDescription(name, 1, escape(card.description || '-'))}</p></div>`
            + '<div class="reader-card-stats">' + stat('SP消耗', card.sp_cost || '-') + stat('Cost', cost)
            + stat('优先度', card.priority || '-') + stat('冷却', cooldown) + stat('最低等级', card.min_level || '-')
            + stat('预热', card.warmup || '-') + '</div>'
            + (effects ? `<div class="reader-card-popup-effects"><span class="reader-card-popup-label">副作用</span>${effects}</div>` : '')
            + '<div class="reader-card-popup-hint" data-no-translate>Bấm để mở trang chi tiết thẻ</div>';
    }
    function showPreview(link) {
        clearTimeout(previewHideTimer);
        previewOpener = link;
        const kind = Object.keys(previews).find(key => link.dataset[key] != null);
        const name = link.dataset[kind];
        const item = previews[kind].data[name];
        if (!item) return;
        if (!cardPopup) {
            cardPopup = document.createElement('div');
            cardPopup.id = 'reader-preview';
            cardPopup.className = 'reader-card-popup';
            cardPopup.setAttribute('role', 'group');
            cardPopup.addEventListener('mouseenter', () => clearTimeout(previewHideTimer));
            cardPopup.addEventListener('mouseleave', schedulePreviewHide);
            document.body.append(cardPopup);
        }
        cardPopup.dataset.name = kind + ':' + name;
        cardPopup.innerHTML = previews[kind].html(name, item);
        cardPopup.hidden = false;
        cardPopup.style.left = '-9999px';
        cardPopup.style.top = '0px';
        // Position after the localization observer has replaced the text, so the size is final.
        (window.requestAnimationFrame || (fn => setTimeout(fn, 16)))(() => {
            if (cardPopup.hidden || cardPopup.dataset.name !== kind + ':' + name) return;
            const rect = link.getBoundingClientRect();
            const box = cardPopup.getBoundingClientRect();
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - box.width - 8));
            const below = rect.bottom + 8;
            const top = below + box.height > window.innerHeight - 8 && rect.top - box.height - 8 > 8
                ? rect.top - box.height - 8 : below;
            cardPopup.style.left = left + 'px';
            cardPopup.style.top = Math.max(8, top) + 'px';
        });
    }
    window.readerHidePreview = () => {
        clearTimeout(previewHideTimer);
        if (cardPopup) cardPopup.hidden = true;
        window.dispatchEvent(new Event('reader-preview-hide'));
    };
    // Pet page: open the pet named in #pet=<name>.
    window.readerOpenPetFromHash = () => {
        const match = location.hash.match(/^#pet=(.+)$/);
        if (!match || typeof selectPet !== 'function') return;
        let name;
        try {name = decodeURIComponent(match[1]);} catch (error) {return;}
        if (!DATA.pets[name]) return;
        selectPet(name);
        const list = document.getElementById('petList');
        const item = list?.querySelector('.pet-item.selected');
        if (item) list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    };
    // Nature page: open the nature named in #nature=<name>.
    window.readerOpenNatureFromHash = () => {
        const match = location.hash.match(/^#nature=(.+)$/);
        if (!match || typeof selectNature !== 'function') return;
        let name;
        try {name = decodeURIComponent(match[1]);} catch (error) {return;}
        const infoMap = typeof READER_NATURE_INFO !== 'undefined' ? READER_NATURE_INFO : DATA.nature_info;
        if (!Object.prototype.hasOwnProperty.call(infoMap, name)) return;
        selectNature(name);
        const list = document.getElementById('natureList');
        const item = list?.querySelector('.nature-item.selected');
        if (item) list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    };
    // Card page: open the card named in #card=<name>.
    window.readerOpenCardFromHash = () => {
        const match = location.hash.match(/^#card=(.+)$/);
        if (!match || typeof selectCard !== 'function') return;
        let name;
        try {name = decodeURIComponent(match[1]);} catch (error) {return;}
        if (!DATA.cards[name]) return;
        selectCard(name);
        const item = Array.from(document.querySelectorAll('.card-list-item')).find(el => el.dataset.card === name);
        // Scroll only the card list, so the page itself stays on the card details.
        const list = document.getElementById('cardList');
        if (item && list) list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    };
    window.readerShowCard = (name, icon) => {
        let panel = document.getElementById('reader-card-art');
        if (!panel) {
            panel = document.createElement('figure');
            panel.id = 'reader-card-art';
            panel.className = 'reader-card-art';
            document.querySelector('.card-header').after(panel);
        }
        const image = images.cards[icon];
        panel.innerHTML = image ? window.readerImageHtml(image.src, name)
            : '<span class="reader-image-missing">Chưa có ảnh thẻ trong dữ liệu game.</span>';
    };
    window.readerShowMount = name => {
        let panel = document.getElementById('reader-mount-art');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'reader-mount-art';
            panel.className = 'reader-mount-art';
            document.getElementById('titleBar').after(panel);
        }
        if (!name) {panel.replaceChildren(); return;}
        const outfits = images.mounts[name] || [];
        panel.innerHTML = outfits.length ? outfits.map(o => '<figure>'
            + window.readerImageHtml(images.models[o.model].src, name)
            + `<figcaption>${escape(o.label)}</figcaption></figure>`).join('')
            : '<span class="reader-image-missing">Chưa có ảnh thú cưỡi trong dữ liệu game.</span>';
    };
    function init() {
        const style = document.createElement('style');
        style.textContent = '.reader-image-button{display:inline-flex;align-items:center;justify-content:center;background:#151b2d;border:1px solid #465069;border-radius:10px;padding:8px;cursor:zoom-in;max-width:100%}.reader-image-button img{display:block;max-width:100%;height:auto}.reader-list-image{width:38px;height:42px;object-fit:contain;flex:none;margin-right:8px}.reader-list-card{height:46px}.pet-item>span:first-child{display:block;min-width:0;flex:1}.pet-item>span:first-child>.reader-list-image{float:left}.pet-item>.count{flex:none;max-width:80px}.card-list-item .name{display:flex;align-items:center}.outfit-card .reader-image-button{width:84px;height:90px}.outfit-card .reader-image-button img{max-height:73px;object-fit:contain}.reader-card-art{margin:16px 0;text-align:center}.reader-card-art img{width:188px;max-height:280px;object-fit:contain}.reader-mount-art{display:flex;flex-wrap:wrap;gap:16px;margin:14px 0}.reader-mount-art figure{margin:0;text-align:center}.reader-mount-art img{width:auto;height:110px;object-fit:contain}.reader-mount-art figcaption{font-size:12px;color:#aab5c9;margin-top:5px}.reader-image-missing{font-size:13px;color:#aab5c9}.reader-nature-head{display:inline-flex;align-items:center;gap:8px;vertical-align:middle}.reader-nature-icon{display:inline-block;width:32px;height:32px;object-fit:contain;flex:none}.reader-nature-none{border:1px dashed #4a5470;border-radius:4px;box-sizing:border-box}.nature-item .reader-nature-icon{width:26px;height:26px}.reader-nature-art{flex:none;padding:6px}.reader-nature-art img{width:64px;height:64px;object-fit:contain}.reader-nature-art-missing{flex:none}.reader-item-head{display:inline-flex;align-items:center;gap:6px;vertical-align:middle}.reader-item-icon{display:inline-block;width:30px;height:30px;object-fit:contain;flex:none;vertical-align:middle}.reader-item-icon.small{width:20px;height:20px;margin:0 3px 0 1px}a.reader-card-link{text-decoration:none;cursor:pointer}a.reader-card-link:hover,a.reader-card-link:focus-visible{border-color:#6ecfa0;color:#fff;outline:none}.reader-card-popup{position:fixed;z-index:1000;width:380px;max-width:calc(100vw - 16px);background:#161d30;color:#e8edf9;border:1px solid #596680;border-radius:12px;padding:14px;box-shadow:0 10px 30px #000a;font-size:13px;line-height:1.5;pointer-events:auto}.reader-card-popup-head{display:flex;gap:12px;align-items:flex-start}.reader-card-popup-head img{width:96px;height:auto;max-height:140px;object-fit:contain;flex:none}.reader-card-popup-title{min-width:0}.reader-card-popup-name{font-size:15px;color:#ffd700;margin-right:8px}.reader-card-rarity{display:inline-block;padding:0 8px;border-radius:10px;font-size:11px;font-weight:bold;color:#fff}.reader-card-popup-skill,.reader-card-popup-attrs{color:#aab5c9;font-size:12px;margin-top:4px}.reader-card-popup-attrs span{margin-right:10px}.reader-card-popup-ids{color:#aab5c9;font-size:12px;margin-top:3px}.reader-card-popup-ids b{color:#ffd700;font-weight:normal}.reader-card-popup-ids i{font-style:normal;margin:0 6px;color:#66708a}.reader-card-popup-label{color:#8cf;font-size:11px}.reader-card-popup-desc{margin-top:10px}.reader-card-popup-desc p{margin:2px 0 0}.reader-card-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:10px}.reader-card-stat{background:#202a44;border-radius:6px;padding:3px 6px;font-size:11px;color:#aab5c9}.reader-card-stat b{display:block;color:#fff;font-size:13px}.reader-card-popup-effects{margin-top:8px;display:flex;flex-wrap:wrap;gap:4px;align-items:center}.reader-card-effect{background:#333;border-radius:6px;padding:1px 6px;font-size:11px}.reader-card-popup-hint{margin-top:8px;color:#7d89a3;font-size:11px}a.reader-pet-link{color:inherit;text-decoration:underline;text-decoration-color:#5a6b8c;text-underline-offset:3px}a.reader-pet-link:hover,a.reader-pet-link:focus-visible{color:#ffd700;outline:none}.reader-card-popup-head img.reader-pet-popup-art{width:84px;max-height:92px}.reader-pet-gen{display:inline-block;padding:0 8px;border-radius:10px;font-size:11px;background:#2a3a5a;color:#8cf}.reader-pet-stats{grid-template-columns:repeat(4,1fr)}#view-items .item-table th:nth-child(2){width:190px!important}.reader-image-dialog{color:#fff;background:#161d30;border:1px solid #596680;border-radius:12px;padding:20px;max-width:90vw;max-height:90vh;text-align:center}.reader-image-dialog::backdrop{background:#000b}.reader-image-dialog img{display:block;width:auto;height:auto;max-width:75vw;max-height:70vh;min-width:134px;object-fit:contain;margin:16px auto}.reader-image-dialog button{background:#35425c;color:#fff;border:1px solid #71809c;border-radius:6px;padding:7px 14px;cursor:pointer}';
        style.textContent += 'a.reader-pet-reference{display:inline-flex;align-items:center;gap:4px;vertical-align:middle;max-width:100%}.reader-pet-reference-icon{display:inline-block;width:22px;height:24px;flex:none;object-fit:contain}.reader-pet-icon-missing{border:1px dashed #58657c;border-radius:3px;color:#8996ad;text-align:center;font:14px/22px sans-serif}.reader-pet-icon-missing::after{content:"?"}';
        style.textContent += '.reader-monster-head{display:inline-flex;align-items:center;gap:8px;vertical-align:middle}.reader-monster-icon-btn{display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;background:none;cursor:zoom-in;flex:none}.reader-monster-icon{display:inline-block;width:30px;height:34px;object-fit:contain;flex:none}.reader-monster-none{border:1px dashed #4a5470;border-radius:4px;box-sizing:border-box}.nature-item .reader-nature-icon{margin-right:6px}.wl-cell{display:inline-flex;align-items:center;gap:4px}.wl-cell .reader-nature-icon{width:18px;height:18px}.list-table .reader-nature-icon{width:22px;height:22px}';
        document.head.append(style);
        const dialog = document.createElement('dialog');
        dialog.className = 'reader-image-dialog';
        dialog.setAttribute('aria-label', 'Xem ảnh trong game');
        dialog.innerHTML = '<button type="button">Đóng ảnh</button><img alt="Ảnh trong game">';
        document.body.append(dialog);
        if (Object.keys(cardData).length || Object.keys(petData).length) {
            const previewLink = target => target instanceof Element ? target.closest('[data-reader-card],[data-reader-pet]') : null;
            document.addEventListener('mouseover', event => {
                const link = previewLink(event.target);
                if (link && !link.contains(event.relatedTarget)) showPreview(link);
            });
            document.addEventListener('mouseout', event => {
                const link = previewLink(event.target);
                if (link && !link.contains(event.relatedTarget)) schedulePreviewHide();
            });
            document.addEventListener('focusin', event => {const link = previewLink(event.target); if (link) showPreview(link);});
            document.addEventListener('focusout', event => {
                if (previewLink(event.target) || cardPopup?.contains(event.target)) schedulePreviewHide();
            });
            window.addEventListener('reader-state-hide', schedulePreviewHide);
            document.addEventListener('keydown', event => {if (event.key === 'Escape' && !event.defaultPrevented) window.readerHidePreview();});
            window.addEventListener('scroll', event => {
                if (cardPopup?.contains(event.target) || document.getElementById('reader-state-popup')?.contains(event.target)) return;
                window.readerHidePreview();
            }, true);
        }
        let opener;
        const close = () => {dialog.close(); opener?.focus();};
        dialog.querySelector('button').addEventListener('click', close);
        dialog.addEventListener('click', event => {if (event.target === dialog) close();});
        document.addEventListener('click', event => {
            const button = event.target.closest('[data-reader-image]');
            if (!button) return;
            event.preventDefault(); event.stopPropagation();
            opener = button;
            const image = dialog.querySelector('img');
            image.src = button.dataset.readerImage;
            image.alt = button.querySelector('img')?.alt || 'Ảnh trong game';
            dialog.showModal();
        }, true);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
