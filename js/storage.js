/**
 * التخزين - مبسط
 */
const STORAGE_KEY = 'kidz_data';
const TEMPLATES_KEY = 'kidz_templates';
const PEOPLE_TEMPLATES_KEY = 'kidz_people_templates';

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) return JSON.parse(saved);
    } catch(e) {}
    return {
        markers: [], children: [], breakLog: [],
        settings: { scheduleDuration: 120, scheduleStart: 0 },
        shiftManagers: { morning: '', evening: '', night: '' },
        notes: '',
        shifts: {
            morning: { id: 'morning', name: 'الصباحي', startTime: 8, endTime: 14, memberIds: [] },
            evening: { id: 'evening', name: 'المسائي', startTime: 14, endTime: 22, memberIds: [] },
            night: { id: 'night', name: 'الليلي', startTime: 22, endTime: 8, memberIds: [] }
        }
    };
}

function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadTemplates() {
    try { return JSON.parse(localStorage.getItem(TEMPLATES_KEY)) || []; } catch(e) { return []; }
}

function saveTemplates(t) { localStorage.setItem(TEMPLATES_KEY, JSON.stringify(t)); }

function loadPeopleTemplates() {
    try { return JSON.parse(localStorage.getItem(PEOPLE_TEMPLATES_KEY)) || []; } catch(e) { return []; }
}

function savePeopleTemplates(t) { localStorage.setItem(PEOPLE_TEMPLATES_KEY, JSON.stringify(t)); }

window.Storage = { loadData, saveData, loadTemplates, saveTemplates, loadPeopleTemplates, savePeopleTemplates, generateId };
