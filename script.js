// ============================================
// 🦆 Donald Duck Memo App - Core Logic
// ============================================

(function () {
    'use strict';

    // --- State ---
    let memos = [];
    let activeMemoId = null;
    let activeFilter = 'all';
    let saveTimeout = null;

    // --- DOM Elements ---
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const elements = {
        sidebar: $('#sidebar'),
        memoList: $('#memoList'),
        memoCount: $('#memoCount'),
        searchInput: $('#searchInput'),
        dateFilter: $('#dateFilter'),
        btnNewMemo: $('#btnNewMemo'),
        btnCreateFirst: $('#btnCreateFirst'),
        mainContent: $('#mainContent'),
        emptyState: $('#emptyState'),
        editorContainer: $('#editorContainer'),
        editorTitle: $('#editorTitle'),
        editorBody: $('#editorBody'),
        editorDate: $('#editorDate'),
        editorChars: $('#editorChars'),
        btnColor: $('#btnColor'),
        btnPin: $('#btnPin'),
        btnDelete: $('#btnDelete'),
        colorPicker: $('#colorPicker'),
        deleteModal: $('#deleteModal'),
        btnCancelDelete: $('#btnCancelDelete'),
        btnConfirmDelete: $('#btnConfirmDelete'),
        mobileToggle: $('#mobileToggle'),
        toast: $('#toast'),
    };

    // --- Utilities ---
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    function formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return '방금 전';
        if (minutes < 60) return `${minutes}분 전`;
        if (hours < 24) return `${hours}시간 전`;
        if (days < 7) return `${days}일 전`;

        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}.${m}.${d}`;
    }

    function formatFullDate(timestamp) {
        const date = new Date(timestamp);
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        const h = String(date.getHours()).padStart(2, '0');
        const min = String(date.getMinutes()).padStart(2, '0');
        return `${y}년 ${m}월 ${d}일 ${h}:${min}`;
    }

    function showToast(message) {
        elements.toast.textContent = message;
        elements.toast.classList.add('show');
        setTimeout(() => elements.toast.classList.remove('show'), 2500);
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // --- Date Filtering Helpers ---
    function getStartOfToday() {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function getStartOfWeek() {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday start
        d.setDate(diff);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function getStartOfMonth() {
        const d = new Date();
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }

    function getDateCategory(timestamp) {
        const todayStart = getStartOfToday();
        const weekStart = getStartOfWeek();
        const monthStart = getStartOfMonth();

        if (timestamp >= todayStart) return 'today';
        if (timestamp >= weekStart) return 'week';
        if (timestamp >= monthStart) return 'month';
        return 'older';
    }

    function getDateCategoryLabel(category) {
        switch (category) {
            case 'today': return '🌟 오늘';
            case 'week': return '📅 이번 주';
            case 'month': return '🗓️ 이번 달';
            case 'older': return '📦 이전';
            default: return '';
        }
    }

    function filterByDate(memosList, filter) {
        if (filter === 'all') return memosList;

        const todayStart = getStartOfToday();
        const weekStart = getStartOfWeek();
        const monthStart = getStartOfMonth();

        return memosList.filter((m) => {
            const ts = m.updatedAt;
            switch (filter) {
                case 'today': return ts >= todayStart;
                case 'week': return ts >= weekStart;
                case 'month': return ts >= monthStart;
                case 'older': return ts < monthStart;
                default: return true;
            }
        });
    }

    // --- Storage ---
    function loadMemos() {
        try {
            const data = localStorage.getItem('donaldMemoApp_memos');
            memos = data ? JSON.parse(data) : [];
        } catch (e) {
            memos = [];
        }
    }

    function saveMemos() {
        localStorage.setItem('donaldMemoApp_memos', JSON.stringify(memos));
    }

    // --- Rendering ---
    function renderMemoList(filter = '') {
        const query = filter.toLowerCase().trim();
        let filtered = memos;

        // Text search
        if (query) {
            filtered = filtered.filter(
                (m) =>
                    m.title.toLowerCase().includes(query) ||
                    m.body.toLowerCase().includes(query)
            );
        }

        // Date filter
        filtered = filterByDate(filtered, activeFilter);

        // Sort: pinned first, then by updatedAt descending
        filtered.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return b.updatedAt - a.updatedAt;
        });

        elements.memoList.innerHTML = '';

        // Group by date category if showing 'all'
        if (activeFilter === 'all' && filtered.length > 0) {
            const groups = {};
            const order = ['today', 'week', 'month', 'older'];

            // Separate pinned
            const pinned = filtered.filter(m => m.pinned);
            const unpinned = filtered.filter(m => !m.pinned);

            // Render pinned section
            if (pinned.length > 0) {
                const header = document.createElement('div');
                header.className = 'date-group-header';
                header.textContent = '📌 고정됨';
                elements.memoList.appendChild(header);

                pinned.forEach((memo) => {
                    elements.memoList.appendChild(createMemoItem(memo));
                });
            }

            // Group unpinned by date
            unpinned.forEach((memo) => {
                const cat = getDateCategory(memo.updatedAt);
                if (!groups[cat]) groups[cat] = [];
                groups[cat].push(memo);
            });

            order.forEach((cat) => {
                if (groups[cat] && groups[cat].length > 0) {
                    const header = document.createElement('div');
                    header.className = 'date-group-header';
                    header.textContent = getDateCategoryLabel(cat);
                    elements.memoList.appendChild(header);

                    groups[cat].forEach((memo) => {
                        elements.memoList.appendChild(createMemoItem(memo));
                    });
                }
            });
        } else {
            // For specific date filters, just list them
            filtered.forEach((memo) => {
                elements.memoList.appendChild(createMemoItem(memo));
            });
        }

        // Update count
        const displayCount = filtered.length;
        elements.memoCount.innerHTML = `<span>${displayCount}</span>개의 메모`;

        // Update filter tab badge
        updateFilterCounts();
    }

    function createMemoItem(memo) {
        const item = document.createElement('div');
        item.className = `memo-item${memo.id === activeMemoId ? ' active' : ''}`;
        item.dataset.id = memo.id;
        item.dataset.color = memo.color || 'default';

        const pinIcon = memo.pinned
            ? `<span class="memo-item-pin">
                 <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                   <line x1="12" y1="17" x2="12" y2="22"/>
                   <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
                 </svg>
               </span>`
            : '';

        const title = memo.title || '제목 없음';
        const preview = memo.body
            ? memo.body.substring(0, 80).replace(/\n/g, ' ')
            : '내용 없음';

        item.innerHTML = `
            <div class="memo-item-header">
                ${pinIcon}
                <div class="memo-item-title">${escapeHtml(title)}</div>
            </div>
            <div class="memo-item-preview">${escapeHtml(preview)}</div>
            <div class="memo-item-date">${formatDate(memo.updatedAt)}</div>
        `;

        item.addEventListener('click', () => selectMemo(memo.id));
        return item;
    }

    function updateFilterCounts() {
        const todayStart = getStartOfToday();
        const weekStart = getStartOfWeek();
        const monthStart = getStartOfMonth();

        const counts = {
            all: memos.length,
            today: memos.filter(m => m.updatedAt >= todayStart).length,
            week: memos.filter(m => m.updatedAt >= weekStart).length,
            month: memos.filter(m => m.updatedAt >= monthStart).length,
            older: memos.filter(m => m.updatedAt < monthStart).length,
        };

        $$('.filter-tab').forEach((tab) => {
            const f = tab.dataset.filter;
            const count = counts[f] || 0;
            // Add count badge if > 0
            const existing = tab.querySelector('.filter-count');
            if (existing) existing.remove();

            if (count > 0 && f !== 'all') {
                const badge = document.createElement('span');
                badge.className = 'filter-count';
                badge.style.cssText = `
                    font-size: 0.65rem;
                    background: rgba(30,136,229,0.15);
                    color: #1E88E5;
                    padding: 1px 6px;
                    border-radius: 50px;
                    margin-left: 2px;
                    font-weight: 700;
                `;
                if (tab.classList.contains('active')) {
                    badge.style.background = 'rgba(255,255,255,0.3)';
                    badge.style.color = 'white';
                }
                badge.textContent = count;
                tab.appendChild(badge);
            }
        });
    }

    function updateEditorUI() {
        const memo = memos.find((m) => m.id === activeMemoId);
        if (!memo) return;

        elements.editorDate.textContent = formatFullDate(memo.updatedAt);
        const charCount = (memo.title || '').length + (memo.body || '').length;
        elements.editorChars.textContent = `${charCount}자`;

        if (memo.pinned) {
            elements.btnPin.classList.add('pinned');
        } else {
            elements.btnPin.classList.remove('pinned');
        }

        $$('.color-dot').forEach((dot) => {
            dot.classList.toggle('active', dot.dataset.color === (memo.color || 'default'));
        });
    }

    // --- Actions ---
    function createMemo() {
        const memo = {
            id: generateId(),
            title: '',
            body: '',
            color: 'default',
            pinned: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
        };

        memos.unshift(memo);
        saveMemos();
        selectMemo(memo.id);

        // Switch to 'all' or 'today' filter to see the new memo
        setActiveFilter('all');

        renderMemoList(elements.searchInput.value);
        setTimeout(() => elements.editorTitle.focus(), 100);
        elements.sidebar.classList.remove('open');

        showToast('꽥! 새 메모가 생성되었어요! 🦆');
    }

    function selectMemo(id) {
        activeMemoId = id;
        const memo = memos.find((m) => m.id === id);
        if (!memo) return;

        elements.emptyState.style.display = 'none';
        elements.editorContainer.style.display = 'flex';

        elements.editorTitle.value = memo.title;
        elements.editorBody.value = memo.body;

        updateEditorUI();
        renderMemoList(elements.searchInput.value);
        elements.sidebar.classList.remove('open');
        elements.colorPicker.style.display = 'none';
    }

    function autoSave() {
        if (!activeMemoId) return;
        const memo = memos.find((m) => m.id === activeMemoId);
        if (!memo) return;

        memo.title = elements.editorTitle.value;
        memo.body = elements.editorBody.value;
        memo.updatedAt = Date.now();

        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
            saveMemos();
            renderMemoList(elements.searchInput.value);
        }, 400);

        updateEditorUI();
    }

    function deleteMemo() {
        if (!activeMemoId) return;
        elements.deleteModal.style.display = 'flex';
    }

    function confirmDelete() {
        memos = memos.filter((m) => m.id !== activeMemoId);
        activeMemoId = null;
        saveMemos();

        elements.deleteModal.style.display = 'none';
        elements.editorContainer.style.display = 'none';
        elements.emptyState.style.display = 'flex';

        renderMemoList(elements.searchInput.value);
        showToast('꽥! 메모가 삭제되었어요 🗑️');
    }

    function togglePin() {
        if (!activeMemoId) return;
        const memo = memos.find((m) => m.id === activeMemoId);
        if (!memo) return;

        memo.pinned = !memo.pinned;
        memo.updatedAt = Date.now();
        saveMemos();
        updateEditorUI();
        renderMemoList(elements.searchInput.value);
        showToast(memo.pinned ? '📌 메모가 고정되었어요!' : '고정이 해제되었어요');
    }

    function toggleColorPicker() {
        const cp = elements.colorPicker;
        cp.style.display = cp.style.display === 'none' ? 'flex' : 'none';
    }

    function setColor(color) {
        if (!activeMemoId) return;
        const memo = memos.find((m) => m.id === activeMemoId);
        if (!memo) return;

        memo.color = color;
        memo.updatedAt = Date.now();
        saveMemos();
        updateEditorUI();
        renderMemoList(elements.searchInput.value);
        elements.colorPicker.style.display = 'none';
    }

    function setActiveFilter(filter) {
        activeFilter = filter;
        $$('.filter-tab').forEach((tab) => {
            tab.classList.toggle('active', tab.dataset.filter === filter);
        });
    }

    // --- Event Listeners ---
    function bindEvents() {
        // New memo
        elements.btnNewMemo.addEventListener('click', createMemo);
        elements.btnCreateFirst.addEventListener('click', createMemo);

        // Editor input
        elements.editorTitle.addEventListener('input', autoSave);
        elements.editorBody.addEventListener('input', autoSave);

        // Search
        elements.searchInput.addEventListener('input', () => {
            renderMemoList(elements.searchInput.value);
        });

        // Date filter tabs
        $$('.filter-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                setActiveFilter(tab.dataset.filter);
                renderMemoList(elements.searchInput.value);
            });
        });

        // Delete
        elements.btnDelete.addEventListener('click', deleteMemo);
        elements.btnConfirmDelete.addEventListener('click', confirmDelete);
        elements.btnCancelDelete.addEventListener('click', () => {
            elements.deleteModal.style.display = 'none';
        });

        // Pin
        elements.btnPin.addEventListener('click', togglePin);

        // Color
        elements.btnColor.addEventListener('click', toggleColorPicker);
        $$('.color-dot').forEach((dot) => {
            dot.addEventListener('click', () => setColor(dot.dataset.color));
        });

        // Close color picker on outside click
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#colorPicker') && !e.target.closest('#btnColor')) {
                elements.colorPicker.style.display = 'none';
            }
        });

        // Close modal on overlay click
        elements.deleteModal.addEventListener('click', (e) => {
            if (e.target === elements.deleteModal) {
                elements.deleteModal.style.display = 'none';
            }
        });

        // Mobile toggle
        elements.mobileToggle.addEventListener('click', () => {
            elements.sidebar.classList.toggle('open');
        });

        // Close sidebar on outside click (mobile)
        document.addEventListener('click', (e) => {
            if (
                window.innerWidth <= 768 &&
                !e.target.closest('#sidebar') &&
                !e.target.closest('#mobileToggle')
            ) {
                elements.sidebar.classList.remove('open');
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                createMemo();
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
                if (document.activeElement !== elements.editorBody) {
                    e.preventDefault();
                    elements.searchInput.focus();
                }
            }
            if (e.key === 'Escape') {
                elements.deleteModal.style.display = 'none';
                elements.colorPicker.style.display = 'none';
            }
        });

        // Donald mascot click easter egg
        const logoArea = $('#logoArea');
        if (logoArea) {
            logoArea.addEventListener('click', () => {
                const quacks = ['꽥꽥! 🦆', '도날드덕이에요! 🎩', '메모하자! ✏️', '오늘도 화이팅! 💪'];
                const msg = quacks[Math.floor(Math.random() * quacks.length)];
                showToast(msg);
            });
        }
    }

    // --- Initialize ---
    function init() {
        loadMemos();
        renderMemoList();
        bindEvents();

        if (memos.length === 0) {
            elements.emptyState.style.display = 'flex';
            elements.editorContainer.style.display = 'none';
        }
    }

    init();
})();
