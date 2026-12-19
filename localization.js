/* Display-only localization: DATA, IDs, joins, formulas and filters stay original. */
(() => {
    'use strict';
    const dictionary = window.INFO_VI_TRANSLATIONS || {};
    const cjk = /[\u3400-\u9fff]/;
    const runs = /[\u3400-\u9fff]+/g;
    const textCache = new Map();
    const textRecords = new WeakMap();
    const attributeRecords = new WeakMap();
    let vietnamese = true;

    function translate(value) {
        const source = String(value ?? '');
        if (!cjk.test(source)) return source;
        if (textCache.has(source)) return textCache.get(source);
        let output = dictionary[source];
        if (output == null) {
            const trimmed = source.trim();
            if (dictionary[trimmed] != null) {
                output = source.replace(trimmed, dictionary[trimmed]);
            } else {
                output = source.replace(runs, part => dictionary[part] == null ? part : ` ${dictionary[part]} `);
                // Chinese level suffixes follow the number; Vietnamese labels precede it.
                output = output.replace(/(\d+)\s*(?:thế hệ|Thế hệ|đời|Đời)\b/g, 'Đời $1');
                output = output.replace(/(\d+)\s*(?:cấp|Cấp)\b/g, 'Cấp $1');
                output = output.replace(/ {2,}/g, ' ');
            }
        }
        if (textCache.size > 30000) textCache.clear();
        textCache.set(source, output);
        return output;
    }

    function normalize(value) {
        return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    }

    window.viIncludes = function (source, query) {
        const text = String(source ?? '');
        const term = normalize(query).trim();
        if (!term) return true;
        return normalize(text).includes(term) || normalize(translate(text)).includes(term)
            || normalize(translate(text.replace(/<[^>]*>/g, ' '))).includes(term);
    };
    window.viText = translate;

    function excluded(element) {
        return !element || !!element.closest('script,style,code,pre,[data-no-translate]');
    }

    function updateText(node) {
        if (excluded(node.parentElement)) return;
        let record = textRecords.get(node);
        if (!record || (node.data !== record.output && node.data !== record.source)) {
            let translated = translate(node.data);
            // A complete release tooltip may also serve as a parameter prefix.
            // Its final full stop must not separate that prefix from the value.
            if (translated !== node.data && node.nextSibling?.nodeType === Node.ELEMENT_NODE
                && node.nextSibling.matches('.pw-val')) {
                translated = translated.replace(/\.\s*$/, '');
            }
            // Source Chinese often joins text and inline parameter spans without spaces.
            // Whitespace collapses normally in HTML and keeps Vietnamese words apart.
            record = {source: node.data, output: translated === node.data ? node.data : ` ${translated.trim()} `};
            textRecords.set(node, record);
        }
        const next = vietnamese ? record.output : record.source;
        if (node.data !== next) node.data = next;
        if (record.source !== record.output && cjk.test(record.source)
            && record.source.trim().length < 160 && node.parentElement.children.length === 0
            && !node.parentElement.hasAttribute('title')) {
            node.parentElement.setAttribute('data-original-text', record.source.trim());
            node.parentElement.setAttribute('title', record.source.trim());
        }
    }

    function updateAttributes(element) {
        if (excluded(element)) return;
        const records = attributeRecords.get(element) || {};
        for (const name of ['placeholder', 'title', 'aria-label', 'alt']) {
            if (!element.hasAttribute(name)) continue;
            const value = element.getAttribute(name);
            let record = records[name];
            if (!record || (value !== record.output && value !== record.source)) {
                record = {source: value, output: translate(value)};
                records[name] = record;
            }
            const original = element.getAttribute('data-original-text');
            const next = name === 'title' && original ? original : (vietnamese ? record.output : record.source);
            if (value !== next) element.setAttribute(name, next);
        }
        attributeRecords.set(element, records);
    }

    function localize(root) {
        if (root.nodeType === Node.TEXT_NODE) {
            updateText(root);
            return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE || excluded(root)) return;
        updateAttributes(root);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.nodeType === Node.TEXT_NODE) updateText(node);
            else updateAttributes(node);
        }
    }

    function init() {
        const bar = document.createElement('nav');
        bar.dataset.noTranslate = '';
        bar.className = 'vi-language-bar';
        bar.innerHTML = '<a href="index.html">← Mục lục tiếng Việt</a>'
            + '<span>Bản dịch tham khảo · Di chuột lên tên để xem chữ gốc</span>'
            + '<button type="button" id="vi-language-toggle">Xem tiếng Trung</button>';
        document.body.prepend(bar);
        const style = document.createElement('style');
        style.textContent = '.vi-language-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 20px;background:#101426;color:#bbb;font:13px system-ui,sans-serif;border-bottom:1px solid #394057}.vi-language-bar a{color:#9cddff;text-decoration:none}.vi-language-bar button{background:#303951;color:#fff;border:1px solid #69738e;padding:7px 12px;border-radius:6px;cursor:pointer}body{font-family:Arial,"Segoe UI",sans-serif!important}';
        document.head.append(style);
        document.documentElement.lang = 'vi';
        const originalTitle = document.title;
        document.title = translate(originalTitle);
        localize(document.body);
        const observer = new MutationObserver(changes => {
            for (const change of changes) {
                if (change.type === 'childList') change.addedNodes.forEach(localize);
                else if (change.type === 'characterData') updateText(change.target);
                else updateAttributes(change.target);
            }
        });
        observer.observe(document.body, {subtree: true, childList: true, characterData: true,
            attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'alt']});
        document.getElementById('vi-language-toggle').addEventListener('click', event => {
            vietnamese = !vietnamese;
            document.documentElement.lang = vietnamese ? 'vi' : 'zh-CN';
            document.title = vietnamese ? translate(originalTitle) : originalTitle;
            event.currentTarget.textContent = vietnamese ? 'Xem tiếng Trung' : 'Xem tiếng Việt';
            localize(document.body);
            window.dispatchEvent(new Event('vi-language-change'));
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
