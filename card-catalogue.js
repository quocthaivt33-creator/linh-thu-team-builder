/* Eligibility and synthesis supplement; the original card DATA stays unchanged. */
(() => {
    'use strict';
    const catalogue = window.READER_CARD_CATALOGUE;
    if (!catalogue) throw new Error('Missing card catalogue data');
    const groups = new Map(catalogue.groups.map(group => [group.id, {...group, names: new Set(group.cards)}]));
    const recipesByCard = new Map();
    catalogue.recipes.forEach(recipe => recipe.outputs.forEach(name => {
        if (!recipesByCard.has(name)) recipesByCard.set(name, []);
        recipesByCard.get(name).push(recipe);
    }));
    let groupId = 'all', lastDetail = '';
    const vi = () => document.documentElement.lang !== 'zh-CN';
    const text = (vietnamese, chinese) => vi() ? vietnamese : chinese;
    const esc = value => String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[char]));
    const groupLabel = group => vi() ? group.label : group.id;
    const cardLabel = name => vi() ? viText(name) : name;
    const refresh = () => renderCardList(document.getElementById('searchInput').value.toLowerCase());
    window.readerCardListEmpty = () => `<div class="card-list-empty" data-no-translate>${text('Không có thẻ phù hợp. Hãy đổi bộ lọc hoặc từ khóa.', '没有符合条件的卡片，请更改筛选或关键词。')}</div>`;

    window.readerCardCatalogueMatch = name => groupId === 'all' || groups.get(groupId).names.has(name);

    let activeOption = -1;
    function positionGroupMenu() {
        const menu = document.getElementById('cardGroupMenu');
        if (!menu || menu.hidden) return;
        const rect = document.getElementById('cardGroupTrigger').getBoundingClientRect();
        const width = Math.min(Math.max(rect.width, 320), window.innerWidth - 24);
        const below = window.innerHeight - rect.bottom - 18, above = rect.top - 18;
        const opensAbove = below < 220 && above > below;
        menu.style.width = width + 'px';
        menu.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) + 'px';
        menu.style.maxHeight = Math.max(80, opensAbove ? above : below) + 'px';
        menu.style.top = opensAbove ? 'auto' : rect.bottom + 6 + 'px';
        menu.style.bottom = opensAbove ? window.innerHeight - rect.top + 6 + 'px' : 'auto';
    }

    function closeGroupMenu(returnFocus = false) {
        const menu = document.getElementById('cardGroupMenu');
        const trigger = document.getElementById('cardGroupTrigger');
        if (!menu || menu.hidden) return;
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        document.getElementById('cardGroupSearch').removeAttribute('aria-activedescendant');
        if (returnFocus) trigger.focus({preventScroll: true});
    }

    function setActiveOption(index) {
        const options = [...document.querySelectorAll('#cardGroupOptions [role="option"]')];
        activeOption = options.length ? Math.max(0, Math.min(index, options.length - 1)) : -1;
        options.forEach((option, i) => option.classList.toggle('active', i === activeOption));
        const search = document.getElementById('cardGroupSearch');
        if (activeOption < 0) search.removeAttribute('aria-activedescendant');
        else {
            search.setAttribute('aria-activedescendant', options[activeOption].id);
            const list = document.getElementById('cardGroupOptions');
            const rect = options[activeOption].getBoundingClientRect(), bounds = list.getBoundingClientRect();
            if (rect.top < bounds.top) list.scrollTop += rect.top - bounds.top;
            else if (rect.bottom > bounds.bottom) list.scrollTop += rect.bottom - bounds.bottom;
        }
    }

    function renderGroupOptions(query = '') {
        const list = document.getElementById('cardGroupOptions');
        const option = (id, label, count) => `<div role="option" id="card-group-option-${id === 'all' ? 'all' : catalogue.groups.findIndex(g => g.id === id)}"
            class="card-group-option" data-group-option="${esc(id)}" aria-selected="${id === groupId}">
            <span>${esc(label)}</span><span class="card-group-count">${count}</span><span class="card-group-check" aria-hidden="true">${id === groupId ? '✓' : ''}</span></div>`;
        const allLabel = text('Tất cả nhóm', '全部卡组');
        let html = !query || viIncludes(allLabel, query) ? option('all', allLabel, Object.keys(DATA.cards).length) : '';
        ['copy', 'named'].forEach(kind => {
            const shown = [...groups.values()].filter(g => g.kind === kind && (!query || viIncludes(g.id, query) || viIncludes(g.label, query)))
                .sort((a, b) => groupLabel(a).localeCompare(groupLabel(b), vi() ? 'vi' : 'zh-CN'));
            if (!shown.length) return;
            const title = text(kind === 'copy' ? 'Nhóm chung' : 'Nhóm riêng', kind === 'copy' ? '共享卡组' : '专属卡组');
            html += `<div role="group" aria-label="${title}"><div class="card-group-heading" aria-hidden="true">${title}</div>`
                + shown.map(g => option(g.id, groupLabel(g), g.cards.length)).join('') + '</div>';
        });
        list.innerHTML = html || `<p class="card-group-empty" role="status">${text('Không tìm thấy nhóm phù hợp.', '没有匹配的卡组。')}</p>`;
        const selected = [...list.querySelectorAll('[role="option"]')].findIndex(el => el.dataset.groupOption === groupId);
        setActiveOption(Math.max(0, selected));
    }

    function openGroupMenu() {
        const menu = document.getElementById('cardGroupMenu');
        menu.hidden = false;
        document.getElementById('cardGroupTrigger').setAttribute('aria-expanded', 'true');
        const search = document.getElementById('cardGroupSearch');
        search.value = '';
        positionGroupMenu();
        search.focus({preventScroll: true});
        renderGroupOptions();
    }

    function updateGroupTrigger() {
        const group = groups.get(groupId);
        document.getElementById('cardGroupValue').textContent = group ? groupLabel(group) : text('Tất cả nhóm', '全部卡组');
        document.getElementById('cardGroupCount').textContent = group ? group.cards.length : Object.keys(DATA.cards).length;
    }

    function chooseGroup(id) {
        closeGroupMenu(true);
        const select = document.getElementById('cardGroupFilter');
        select.value = id;
        select.dispatchEvent(new Event('change', {bubbles: true}));
    }

    function renderControls() {
        const controls = document.getElementById('cardCatalogueFilters');
        controls.innerHTML = `<label id="cardGroupLabel" for="cardGroupTrigger">${text('Nhóm sử dụng thẻ', '用卡组')}</label>
            <select id="cardGroupFilter" hidden aria-hidden="true" tabindex="-1"><option value="all">${text('Tất cả nhóm', '全部卡组')}</option>
            ${['copy', 'named'].map(kind => `<optgroup label="${text(kind === 'copy' ? 'Nhóm chung' : 'Nhóm riêng', kind === 'copy' ? '共享卡组' : '专属卡组')}">
                ${[...groups.values()].filter(g => g.kind === kind).sort((a, b) => groupLabel(a).localeCompare(groupLabel(b), vi() ? 'vi' : 'zh-CN'))
                    .map(g => `<option value="${esc(g.id)}">${esc(groupLabel(g))} (${g.cards.length})</option>`).join('')}
                </optgroup>`).join('')}</select>
            <button type="button" id="cardGroupTrigger" class="card-group-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="cardGroupOptions" aria-labelledby="cardGroupLabel cardGroupValue">
                <span id="cardGroupValue"></span><span id="cardGroupCount" class="card-group-count" aria-hidden="true"></span><span class="card-group-chevron" aria-hidden="true"></span>
            </button>
            <div id="cardGroupMenu" class="card-group-menu" hidden>
                <div class="card-group-search-wrap"><span aria-hidden="true">⌕</span><input type="search" id="cardGroupSearch" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" aria-controls="cardGroupOptions" aria-label="${text('Tìm nhóm thẻ', '搜索卡组')}" placeholder="${text('Tìm nhóm thẻ…', '搜索卡组…')}"></div>
                <div id="cardGroupOptions" role="listbox" aria-labelledby="cardGroupLabel"></div>
            </div>`;
        document.getElementById('cardGroupFilter').value = groupId;
        updateGroupTrigger();
    }

    function groupButton(group) {
        return `<button type="button" class="card-group-link" data-card-group="${esc(group.id)}" title="${esc(text('Lọc nhóm ', '筛选卡组：') + groupLabel(group))}">${esc(groupLabel(group))} ↗</button>`;
    }

    window.readerRenderCardCatalogue = name => {
        const key = name + ':' + vi();
        if (key === lastDetail) return;
        lastDetail = key;
        let panel = document.getElementById('cardCatalogueDetails');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'cardCatalogueDetails';
            panel.dataset.noTranslate = '';
            document.querySelector('.card-frame').append(panel);
        }
        const memberships = [...groups.values()].filter(group => group.names.has(name));
        const recipes = recipesByCard.get(name) || [];
        panel.innerHTML = `<section class="card-catalogue-section"><h3>${text('Nhóm sử dụng', '用卡组')}</h3>
            <div class="card-group-links">${memberships.slice(0, 6).map(groupButton).join('') || `<p class="card-catalogue-hint">${text('Chưa ghi nhận nhóm; xem phạm vi sử dụng phía trên.', '暂未收录卡组，请查看上方适用范围。')}</p>`}</div>
            ${memberships.length > 6 ? `<details><summary>${text('Xem thêm', '展开')} ${memberships.length - 6} ${text('nhóm', '组')}</summary><div class="card-group-links">${memberships.slice(6).map(groupButton).join('')}</div></details>` : ''}
            </section><section class="card-catalogue-section"><h3>${text('Ghép thẻ', '卡片合成')}</h3>
            ${recipes.length ? recipes.map(recipe => `<article class="card-recipe" data-recipe-id="${recipe.id}">
                <h4>${text('Công thức', '配方')} #${recipe.id} · ${esc(cardLabel(recipe.name))}</h4>
                <table class="card-materials"><thead><tr><th>${text('Nguyên liệu', '材料')}</th><th>${text('Tối thiểu', '最少数量')}</th></tr></thead><tbody>
                ${recipe.materials.map(material => `<tr><td>${esc(vi() ? material.name_vi : material.name)}<small>ID ${material.id}</small></td><td>${material.minimum}</td></tr>`).join('')}
                </tbody></table>
                <p class="card-catalogue-hint">${text('Số lượng tối thiểu theo bảng ghép; 0 nghĩa là bảng không đặt mức tối thiểu cho nguyên liệu đó.', '以上为配方表的最少数量，0表示该材料没有最低数量要求。')}</p>
                <h4>${text('Các thẻ đầu ra', '产出卡片')}</h4><div class="card-output-links">
                ${recipe.outputs.map(output => output === name
                    ? `<span class="card-output-current" aria-current="true">${esc(cardLabel(output))}</span>`
                    : `<a href="#card=${encodeURIComponent(output)}" data-card-output="${esc(output)}">${esc(cardLabel(output))} ↗</a>`).join('')}
                </div><p class="card-catalogue-hint">${text('Các đầu ra được ghi nhận cho công thức này. Chưa có dữ liệu tỷ lệ ra từng biến thể.', '此配方收录的产出；暂无各变体的产出概率数据。')}</p>
            </article>`).join('') : `<p class="card-catalogue-hint">${text('Chưa ghi nhận công thức cho thẻ này trong dữ liệu hiện có.', '现有数据中暂未收录此卡配方。')}</p>`}
            ${(catalogue.npcs[name] || []).length ? `<p class="card-recipe-npcs"><b>${text('NPC có mục ghép thẻ này', '收录此卡合成项的NPC')}:</b> ${catalogue.npcs[name].map(npc => `${esc(vi() ? npc.name_vi : npc.name)} <small>(ID ${npc.id})</small>`).join(' · ')}</p>` : ''}
            </section>`;
    };

    function resetFilters() {
        groupId = 'all';
        document.getElementById('searchInput').value = '';
        currentRarity = 'all';
        selectedCastTypes.clear(); selectedAttackAttrs.clear();
        document.querySelectorAll('.rarity-btn').forEach(button => button.classList.toggle('active', button.dataset.rarity === 'all'));
        renderFilterTags();
        renderControls();
        refresh();
    }

    document.addEventListener('DOMContentLoaded', () => {
        const controls = document.getElementById('cardCatalogueFilters');
        renderControls();
        controls.addEventListener('change', event => {
            if (event.target.id !== 'cardGroupFilter') return;
            groupId = event.target.value;
            updateGroupTrigger();
            closeGroupMenu();
            refresh();
            document.getElementById('cardList').scrollTop = 0;
        });
        controls.addEventListener('click', event => {
            if (event.target.closest('#cardGroupTrigger')) {
                if (document.getElementById('cardGroupMenu').hidden) openGroupMenu(); else closeGroupMenu();
            }
            const option = event.target.closest('[data-group-option]');
            if (option) chooseGroup(option.dataset.groupOption);
        });
        controls.addEventListener('pointerdown', event => {
            // Keep the search focused until the option's click selects it.
            if (event.target.closest('[data-group-option]')) event.preventDefault();
        });
        controls.addEventListener('input', event => {
            if (event.target.id === 'cardGroupSearch') renderGroupOptions(event.target.value.trim());
        });
        controls.addEventListener('keydown', event => {
            const trigger = event.target.closest('#cardGroupTrigger');
            if (trigger && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                event.preventDefault(); openGroupMenu(); return;
            }
            if (!event.target.closest('#cardGroupMenu')) return;
            if (event.key === 'Escape') {event.preventDefault(); closeGroupMenu(true);}
            if (event.key === 'Tab') closeGroupMenu(true);
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault(); setActiveOption(activeOption + (event.key === 'ArrowDown' ? 1 : -1));
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                const option = document.querySelectorAll('#cardGroupOptions [role="option"]')[activeOption];
                if (option) chooseGroup(option.dataset.groupOption);
            }
        });
        document.addEventListener('click', event => {
            if (!event.target.closest('#cardGroupMenu, #cardGroupTrigger')) closeGroupMenu();
        });
        controls.addEventListener('focusout', event => {
            if (!controls.contains(event.relatedTarget)) closeGroupMenu();
        });
        document.querySelector('.control-panel').addEventListener('scroll', () => closeGroupMenu());
        window.addEventListener('resize', positionGroupMenu);
        document.querySelector('.card-display').addEventListener('click', event => {
            const group = event.target.closest('[data-card-group]');
            if (group) {
                groupId = group.dataset.cardGroup;
                renderControls(); refresh();
                document.getElementById('cardGroupTrigger').focus();
                document.getElementById('cardList').scrollTop = 0;
            }
            const output = event.target.closest('[data-card-output]');
            if (output) {
                event.preventDefault();
                const name = output.dataset.cardOutput;
                if (![...document.querySelectorAll('.card-list-item')].some(item => item.dataset.card === name)) resetFilters();
                selectCard(name);
                location.hash = 'card=' + encodeURIComponent(name);
                readerOpenCardFromHash();
                document.querySelector('.card-display').scrollTop = 0;
            }
        });
        document.getElementById('cardList').addEventListener('keydown', event => {
            const item = event.target.closest('.card-list-item');
            if (item && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault(); selectCard(item.dataset.card);
            }
        });
        window.addEventListener('vi-language-change', () => {
            renderControls();
            const hint = document.getElementById('cardSelectionHint');
            if (hint) hint.textContent = text('Chọn một thẻ trong danh sách để xem chi tiết.', '请从列表选择一张卡片查看详情。');
            if (!document.querySelector('.card-list-item')) refresh();
            if (currentCard) readerRenderCardCatalogue(currentCard);
        });
    });
})();
