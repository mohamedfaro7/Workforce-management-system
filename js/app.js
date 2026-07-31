/**
 * التطبيق الرئيسي - مبسط وشغال
 */
let data = null;
let swapMode = false;
let firstSwapMarker = null;
let countdownInterval = null;
let lastRemaining = -1;

// ===== التهيئة =====
function init() {
    data = Storage.loadData();
    fixDataConsistency();
    renderAll();
    setupEvents();
    startCountdown();
    initDarkMode();
}

function fixDataConsistency() {
    let changed = false;
    data.children.forEach(child => {
        // تأكد من وجود كل الحقول
        if (child.standingWarning === undefined) { child.standingWarning = false; changed = true; }
        if (child.lastMarkerId === undefined) { child.lastMarkerId = null; changed = true; }
        if (child.standingSince === undefined) { child.standingSince = null; changed = true; }
        if (child.breakUntil === undefined) { child.breakUntil = null; changed = true; }
        if (child.breakType === undefined) { child.breakType = null; changed = true; }
        if (child.breakSchedule === undefined) { child.breakSchedule = null; changed = true; }
        if (child.breakOriginalMarkerId === undefined) { child.breakOriginalMarkerId = null; changed = true; }
    });
    // 1) أطفال بيشعوا لمكان مش موجود
    data.children.forEach(child => {
        if (child.currentMarkerId) {
            const marker = data.markers.find(m => m.id === child.currentMarkerId);
            if (!marker) {
                child.currentMarkerId = null;
                child.state = null;
                child.placedAt = null;
                changed = true;
            }
        }
    });
    // 2) أماكن بتشير لطفل مش موجود
    data.markers.forEach(marker => {
        if (marker.childId) {
            const child = data.children.find(c => c.id === marker.childId);
            if (!child) {
                marker.childId = null;
                changed = true;
            }
        }
    });
    // 3) تعارض: طفل في مكان X لكن المكان X مش بيشير للطفل
    data.children.forEach(child => {
        if (child.currentMarkerId) {
            const marker = data.markers.find(m => m.id === child.currentMarkerId);
            if (marker && marker.childId !== child.id) {
                marker.childId = child.id;
                changed = true;
            }
        }
    });
    // 4) تعارض: المكان بيشير لطفل بس الطفل في مكان تاني
    data.markers.forEach(marker => {
        if (marker.childId) {
            const child = data.children.find(c => c.id === marker.childId);
            if (child && child.currentMarkerId !== marker.id) {
                marker.childId = null;
                changed = true;
            }
        }
    });
    // 5) أطفال في الانتظار مش المفروض يكون عندهم مكان
    data.children.forEach(child => {
        if (child.currentMarkerId) {
            const marker = data.markers.find(m => m.id === child.currentMarkerId);
            if (marker && marker.childId !== child.id) {
                // الطفل في مكان مش عايزه → شيله
                child.currentMarkerId = null;
                child.state = null;
                child.placedAt = null;
                changed = true;
            }
        }
    });
    if (changed) {
        Storage.saveData(data);
        notify('تم إصلاح البيانات تلقائياً ✅', 'info');
    }
}

// ===== الأحداث =====
function setupEvents() {
    // الخريطة
    document.getElementById('mapContainer').addEventListener('click', handleMapClick);

    // النماذج
    document.getElementById('markerForm').addEventListener('submit', handleMarkerSubmit);
    document.getElementById('childForm').addEventListener('submit', handleChildSubmit);

    // أزرار رئيسية
    document.getElementById('swapAllBtn').addEventListener('click', swapAll);
    document.getElementById('autoPlaceBtn').addEventListener('click', autoPlaceChildren);
    document.getElementById('clearAllBtn').addEventListener('click', clearAll);
    document.getElementById('showScheduleBtn').addEventListener('click', showSchedule);
    document.getElementById('swapTwoBtn').addEventListener('click', startSwapTwo);
    document.getElementById('cancelSwapBtn').addEventListener('click', cancelSwap);

    // الأيقونات
    document.querySelectorAll('input[name="photoOption"]').forEach(r => {
        r.addEventListener('change', (e) => {
            document.getElementById('iconsGrid').style.display = e.target.value === 'icon' ? 'grid' : 'none';
            document.getElementById('childPhoto').style.display = e.target.value === 'upload' ? 'block' : 'none';
        });
    });
    document.getElementById('childPhoto').addEventListener('change', handlePhotoUpload);
    document.getElementById('childGender').addEventListener('change', () => loadIcons(document.getElementById('childGender').value));

    // الإعدادات
    document.getElementById('applySettingsBtn').addEventListener('click', applySettings);

    // الملاحظات
    document.getElementById('saveNotesBtn').addEventListener('click', saveNotes);

    // مسؤولي المناوبات
    document.getElementById('saveManagersBtn').addEventListener('click', saveManagers);

    // القوالب
    document.getElementById('saveTemplateBtn').addEventListener('click', openSaveTemplateModal);
    document.getElementById('templateForm').addEventListener('submit', saveTemplate);
    document.getElementById('savePeopleTemplateBtn').addEventListener('click', openSavePeopleTemplateModal);
    document.getElementById('peopleTemplateForm').addEventListener('submit', savePeopleTemplate);

    // تبديل قوائم القوالب
    document.getElementById('templatesBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('templatesMenu').classList.toggle('active');
        document.getElementById('peopleTemplatesMenu').classList.remove('active');
    });
    document.getElementById('peopleTemplatesBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('peopleTemplatesMenu').classList.toggle('active');
        document.getElementById('templatesMenu').classList.remove('active');
    });

    // إغلاق القوائم عند النقر خارجها
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.templates-dropdown')) {
            document.getElementById('templatesMenu').classList.remove('active');
            document.getElementById('peopleTemplatesMenu').classList.remove('active');
        }
    });

    // إغلاق النوافذ
    document.querySelectorAll('.modal').forEach(m => {
        m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('active'); });
    });
}

// ===== الخريطة =====
function handleMapClick(e) {
    if (e.target.closest('.marker')) return;
    const rect = document.getElementById('mapContainer').getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    if (swapMode) return;

    document.getElementById('markerX').value = x;
    document.getElementById('markerY').value = y;
    document.getElementById('markerId').value = '';
    document.getElementById('markerModalTitle').textContent = 'إضافة مكان جديد';
    document.getElementById('markerForm').reset();
    updateMarkerChildSelect();
    openModal('markerModal');
}

function handleMarkerSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('markerId').value;
    const name = document.getElementById('markerName').value.trim();
    const x = parseFloat(document.getElementById('markerX').value);
    const y = parseFloat(document.getElementById('markerY').value);
    const type = document.getElementById('markerType').value;
    const positionType = document.getElementById('markerPositionType').value;
    const childId = document.getElementById('markerChild').value || null;
    const canBeEmpty = document.getElementById('markerCanBeEmpty').checked;

    let isNew = !id;

    if (id) {
        const old = data.markers.find(m => m.id === id);
        if (old && old.childId && old.childId !== childId) {
            const ch = data.children.find(c => c.id === old.childId);
            if (ch) { ch.currentMarkerId = null; ch.state = null; ch.placedAt = null; }
        }
        Object.assign(old, { name, type, positionType, childId, canBeEmpty });
        if (childId) assignChildToMarker(childId, id);
    } else {
        const marker = { id: Storage.generateId(), name, x, y, type, positionType, childId, canBeEmpty };
        data.markers.push(marker);
        if (childId) {
            assignChildToMarker(childId, marker.id);
        } else {
            // مكان جديد فاضي - حاول تحط فيه حد من الانتظار
            const waiting = data.children.filter(c => !c.currentMarkerId);
            const compatible = waiting.find(c => canPlace(c, marker));
            if (compatible) {
                compatible.lastMarkerId = null;
                compatible.currentMarkerId = marker.id;
                compatible.placedAt = Date.now();
                marker.childId = compatible.id;
                applyStandingState(compatible, marker);
                notify(`تم وضع ${compatible.name} في المكان الجديد "${name || 'المكان'}"`, 'success');
            }
        }
    }

    Storage.saveData(data);
    closeModal('markerModal');
    renderAll();
}

function applyStandingState(child, marker) {
    const newState = marker.positionType === 'standing' ? 'standing' : 'sitting';
    child.state = newState;
    child.shiftFinished = false;
    child.standingWarning = false;
    if (newState === 'sitting') {
        child.standingSince = null;
    } else {
        child.standingSince = Date.now();
    }
}

function assignChildToMarker(childId, markerId) {
    data.markers.forEach(m => { if (m.childId === childId && m.id !== markerId) m.childId = null; });
    const child = data.children.find(c => c.id === childId);
    const marker = data.markers.find(m => m.id === markerId);
    if (child && marker) {
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = markerId;
        child.placedAt = Date.now();
        applyStandingState(child, marker);
    }
}

window.deleteMarker = deleteMarker;
function deleteMarker() {
    const id = document.getElementById('markerId').value;
    if (!id) { closeModal('markerModal'); return; }
    if (!confirm('هل أنت متأكد من حذف هذا المكان؟')) return;
    const marker = data.markers.find(m => m.id === id);
    if (marker && marker.childId) {
        const ch = data.children.find(c => c.id === marker.childId);
        if (ch) { ch.currentMarkerId = null; ch.state = null; ch.placedAt = null; }
    }
    data.markers = data.markers.filter(m => m.id !== id);
    Storage.saveData(data);
    closeModal('markerModal');
    renderAll();
    notify('تم حذف المكان', 'success');
}

// ===== الأطفال =====
function handleChildSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('childId').value;
    const name = document.getElementById('childName').value.trim();
    const gender = document.getElementById('childGender').value;
    const markerId = document.getElementById('childMarker').value || null;
    const badge = document.querySelector('input[name="badgeOption"]:checked')?.value || '';
    const shiftId = document.getElementById('childShift').value || null;

    if (!name) { notify('أدخل الاسم', 'error'); return; }

    let photo, photoType;
    if (document.querySelector('input[name="photoOption"]:checked')?.value === 'icon') {
        photo = document.querySelector('.icon-option.selected')?.textContent || '👤';
        photoType = 'icon';
    } else {
        const img = document.getElementById('photoPreview').querySelector('img');
        if (!img) { notify('اختار صورة', 'error'); return; }
        photo = img.src;
        photoType = 'upload';
    }

    // تحديد أوقات الشيفت من المنوابة
    let shiftStart = null, shiftEnd = null;
    if (shiftId && data.shifts[shiftId]) {
        shiftStart = data.shifts[shiftId].startTime;
        shiftEnd = data.shifts[shiftId].endTime;
    }

    // جدول البريك
    let breakSchedule = null;
    const breakTimeVal = document.getElementById('childBreakTime').value;
    const breakDurVal = parseInt(document.getElementById('childBreakDuration').value) || 0;
    if (breakDurVal > 0 && breakTimeVal) {
        const [bh, bm] = breakTimeVal.split(':').map(Number);
        breakSchedule = { shiftId: shiftId || null, startTime: bh, startMinute: bm, duration: breakDurVal };
    }

    if (id) {
        const child = data.children.find(c => c.id === id);
        Object.assign(child, { name, gender, photo, photoType, badge, shiftId, shiftStart, shiftEnd, breakSchedule });
        if (markerId) {
            assignChildToMarker(id, markerId);
        } else {
            child.currentMarkerId = null;
            child.state = null;
            child.placedAt = null;
        }
    } else {
        const child = {
            id: Storage.generateId(), name, gender, photo, photoType, badge,
            currentMarkerId: null, lastMarkerId: null, state: null, placedAt: null,
            shiftId, shiftStart, shiftEnd, shiftFinished: false, standingWarning: false, standingSince: null,
            breakSchedule, breakOriginalMarkerId: null
        };
        data.children.push(child);
        if (markerId) assignChildToMarker(child.id, markerId);
    }

    // إضافة الشخص للمناوبة لو اختار واحدة
    if (shiftId && data.shifts[shiftId]) {
        if (!data.shifts[shiftId].memberIds.includes(data.children.find(c => c.id === id || c.name === name)?.id)) {
            const newChildId = id || data.children[data.children.length - 1].id;
            if (!data.shifts[shiftId].memberIds.includes(newChildId)) {
                data.shifts[shiftId].memberIds.push(newChildId);
            }
        }
    }

    Storage.saveData(data);
    closeModal('childModal');
    renderAll();
    notify(id ? 'تم التحديث' : ('تمت الإضافة' + (shiftId ? ' في ' + data.shifts[shiftId]?.name : '')), 'success');
}

function handlePhotoUpload(e) {
    const file = e.target.files[0];
    if (!file || file.size > 2 * 1024 * 1024) { notify('حجم الصورة كبير', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
        document.getElementById('photoPreview').innerHTML = `<img src="${ev.target.result}" alt="معاينة">`;
    };
    reader.readAsDataURL(file);
}

function openChildModal(child = null) {
    document.getElementById('childForm').reset();
    document.getElementById('photoPreview').innerHTML = '<span>لا توجد صورة</span>';
    document.querySelectorAll('.icon-option').forEach(el => el.classList.remove('selected'));
    document.getElementById('iconsGrid').style.display = 'none';
    document.getElementById('childPhoto').style.display = 'block';

    if (child) {
        document.getElementById('childModalTitle').textContent = 'تعديل البيانات';
        document.getElementById('childId').value = child.id;
        document.getElementById('childName').value = child.name;
        document.getElementById('childGender').value = child.gender;
        document.getElementById('childShift').value = child.shiftId || '';
        if (child.breakSchedule) {
            const bs = child.breakSchedule;
            document.getElementById('childBreakTime').value = String(bs.startTime).padStart(2,'0') + ':' + String(bs.startMinute).padStart(2,'0');
            document.getElementById('childBreakDuration').value = bs.duration || 0;
        } else {
            document.getElementById('childBreakTime').value = '';
            document.getElementById('childBreakDuration').value = '0';
        }
        if (child.badge) {
            const r = document.querySelector(`input[name="badgeOption"][value="${child.badge}"]`);
            if (r) r.checked = true;
        }
        if (child.photoType === 'icon') {
            document.querySelector('input[name="photoOption"][value="icon"]').checked = true;
            document.getElementById('iconsGrid').style.display = 'grid';
            document.getElementById('childPhoto').style.display = 'none';
            loadIcons(child.gender);
            const opt = Array.from(document.querySelectorAll('.icon-option')).find(o => o.textContent === child.photo);
            if (opt) opt.click();
        } else if (child.photo) {
            document.getElementById('photoPreview').innerHTML = `<img src="${child.photo}" alt="معاينة">`;
        }
    } else {
        document.getElementById('childModalTitle').textContent = 'إضافة شخص';
        document.getElementById('childId').value = '';
    }

    updateChildMarkerSelect(child?.currentMarkerId, child?.gender || 'girl');
    loadIcons(child?.gender || 'girl');
    openModal('childModal');
}

function openChildModalForShift() { openChildModal(); }

// ===== helpers =====
function canPlace(child, marker) {
    if (marker.type === 'girls' && child.gender !== 'girl') return false;
    if (marker.type === 'boys' && child.gender !== 'boy') return false;
    return true;
}

// ===== التبديل الدائري - كل شخص يروح مكان جديد =====
function swapAll() {
    const occupied = data.markers.filter(m => m.childId);
    if (occupied.length < 2) { notify('محتاج شخصين على الأقل', 'info'); return; }

    const now = Date.now();
    const children = data.children;

    const sorted = [...data.markers].sort((a, b) => a.name.localeCompare(b.name, 'ar') || a.x - b.x);

    // الخطوة 1: نقل الناس اللي واقفين أكتر من ساعتين لأماكن قاعدة فاضية
    const standingTooLong = [];
    occupied.forEach(m => {
        const c = children.find(ch => ch.id === m.childId);
        if (c && c.standingWarning && m.positionType === 'standing') {
            standingTooLong.push(c);
        }
    });

    const assignment = {};
    const usedMarkers = new Set();

    standingTooLong.forEach(child => {
        const target = sorted.find(m => {
            if (usedMarkers.has(m.id)) return false;
            if (m.positionType === 'standing') return false;
            if (!canPlace(child, m)) return false;
            if (!m.childId) return true;
            return false;
        });
        if (target) {
            assignment[child.id] = target.id;
            usedMarkers.add(target.id);
        }
    });

    // تنفيذ نقل الواقفين
    if (Object.keys(assignment).length > 0) {
        const newPositions = {};
        Object.entries(assignment).forEach(([childId, markerId]) => {
            const oldMarkerId = children.find(c => c.id === childId)?.currentMarkerId;
            if (oldMarkerId) newPositions[oldMarkerId] = null;
            newPositions[markerId] = childId;
        });
        Object.entries(newPositions).forEach(([markerId, childId]) => {
            const marker = data.markers.find(m => m.id === markerId);
            if (!marker) return;
            if (childId === null) {
                marker.childId = null;
            } else {
                const child = children.find(c => c.id === childId);
                if (child && marker) {
                    marker.childId = childId;
                    child.lastMarkerId = child.currentMarkerId;
                    child.currentMarkerId = markerId;
                    child.placedAt = now;
                    applyStandingState(child, marker);
                }
            }
        });
    }

    // الخطوة 2: دوران دائري ذكي - بناء سايكولات من التوافق المتبادل
    const occupiedAfter = sorted.filter(m => m.childId && !usedMarkers.has(m.id));
    const rotationPlan = {};

    // لكل مكان، ايه الأماكن التانية اللي المتبادلة ممكنة
    const compat = {};
    occupiedAfter.forEach(mA => {
        const cA = children.find(c => c.id === mA.childId);
        if (!cA) return;
        compat[mA.id] = occupiedAfter.filter(mB => {
            if (mB.id === mA.id) return false;
            const cB = children.find(c => c.id === mB.childId);
            if (!cB) return false;
            return canPlace(cA, mB) && canPlace(cB, mA);
        }).map(m => m.id);
    });

    // بناء سايكولات (دوران دائري)
    const visited = new Set();

    for (const m of occupiedAfter) {
        if (visited.has(m.id)) continue;
        const cycle = [m.id];
        visited.add(m.id);
        let current = m.id;

        // دور على أطول سايكل ممكن
        while (true) {
            const options = (compat[current] || []).filter(id => !visited.has(id));
            if (options.length === 0) break;
            // اختار أقرب مكان في الترتيب
            const nextId = options[0];
            cycle.push(nextId);
            visited.add(nextId);
            current = nextId;
        }

        if (cycle.length >= 2) {
            for (let i = 0; i < cycle.length; i++) {
                const fromMarkerId = cycle[i];
                const toMarkerId = cycle[(i + 1) % cycle.length];
                const marker = data.markers.find(mk => mk.id === fromMarkerId);
                if (marker && marker.childId) {
                    rotationPlan[marker.childId] = toMarkerId;
                }
            }
        }
    }

    // لو حد ما اتقالش، جرب تبديل زوجي مباشر
    const unpaired = occupiedAfter.filter(m => !rotationPlan[data.markers.find(mk => mk.id === m.id)?.childId]);
    for (let i = 0; i < unpaired.length; i++) {
        const mA = unpaired[i];
        const cA = children.find(c => c.id === mA.childId);
        if (!cA) continue;
        for (let j = i + 1; j < unpaired.length; j++) {
            const mB = unpaired[j];
            const cB = children.find(c => c.id === mB.childId);
            if (!cB) continue;
            if (canPlace(cA, mB) && canPlace(cB, mA)) {
                rotationPlan[cA.id] = mB.id;
                rotationPlan[cB.id] = mA.id;
                break;
            }
        }
    }

    // تنفيذ الدوران - بشكل ذري
    if (Object.keys(rotationPlan).length > 0) {
        const markerUpdates = {};
        Object.entries(rotationPlan).forEach(([childId, markerId]) => {
            markerUpdates[markerId] = childId;
        });
        Object.entries(rotationPlan).forEach(([childId]) => {
            const oldMarkerId = children.find(c => c.id === childId)?.currentMarkerId;
            if (oldMarkerId && !(oldMarkerId in markerUpdates)) {
                markerUpdates[oldMarkerId] = null;
            }
        });
        Object.entries(markerUpdates).forEach(([markerId, childId]) => {
            const marker = data.markers.find(m => m.id === markerId);
            if (marker) marker.childId = childId;
        });
        Object.entries(rotationPlan).forEach(([childId, markerId]) => {
            const child = children.find(c => c.id === childId);
            const marker = data.markers.find(m => m.id === markerId);
            if (child && marker) {
                child.lastMarkerId = child.currentMarkerId;
                child.currentMarkerId = markerId;
                child.placedAt = now;
                applyStandingState(child, marker);
            }
        });
    }

    // الخطوة 3: تأكد الأماكن الإجبارية (canBeEmpty=false) فاضية
    sorted.forEach(gm => {
        if (gm.canBeEmpty !== false) return;
        if (gm.childId) return;
        const neededGender = (gm.type === 'girls') ? 'girl' : (gm.type === 'boys') ? 'boy' : null;
        const filler = children.find(c => {
            if (!c.currentMarkerId) return false;
            if (c.currentMarkerId === gm.id) return false;
            if (neededGender && c.gender !== neededGender) return false;
            const src = data.markers.find(m => m.id === c.currentMarkerId);
            return src && src.canBeEmpty !== false;
        });
        if (filler) {
            const oldM = data.markers.find(m => m.id === filler.currentMarkerId);
            if (oldM) oldM.childId = null;
            gm.childId = filler.id;
            filler.lastMarkerId = filler.currentMarkerId;
            filler.currentMarkerId = gm.id;
            filler.placedAt = Date.now();
            applyStandingState(filler, gm);
        }
    });

    Storage.saveData(data);
    renderAll();

    const total = Object.keys(assignment).length + Object.keys(rotationPlan).length;
    if (total > 0) {
        const standingMoved = Object.keys(assignment).length;
        let msg = `تم تدوير ${total} شخص 🔄`;
        if (standingMoved > 0) msg += ` (${standingMoved} اتنقلوا من الوقوف للقعدة)`;
        notify(msg, 'success');
    } else {
        notify('مفيش تبديل ممكن - التوافق مش كافي', 'warning');
    }
}

function scrollToWaiting() {
    const section = document.getElementById('waitingSection');
    if (section) {
        const tabContent = document.querySelector('.tab-content.active');
        if (tabContent) {
            setTimeout(() => {
                section.scrollIntoView({ behavior: 'smooth', block: 'end' });
            }, 200);
        }
    }
}

function autoPlaceChildren() {
    // الأولوية: أماكن حد خلص شيفتو، بعدين أماكن فاضية
    const finishedMarkers = data.markers.filter(m => {
        if (!m.childId) return false;
        const c = data.children.find(ch => ch.id === m.childId);
        return c && c.shiftFinished;
    });
    const emptyMarkers = data.markers.filter(m => !m.childId);
    const allAvailable = [...finishedMarkers, ...emptyMarkers];

    const freeChildren = data.children.filter(c => !c.currentMarkerId);

    if (allAvailable.length === 0) { notify('مفيش أماكن متاحة', 'warning'); return; }
    if (freeChildren.length === 0) { notify('مفيش أشخاص متاحين', 'warning'); return; }

    let placed = 0;
    const usedChildIds = new Set();

    allAvailable.forEach(marker => {
        if (usedChildIds.size >= freeChildren.length) return;

        const child = freeChildren.find(c => {
            if (usedChildIds.has(c.id)) return false;
            if (marker.type === 'girls' && c.gender !== 'girl') return false;
            if (marker.type === 'boys' && c.gender !== 'boy') return false;
            return true;
        });

        if (child) {
            usedChildIds.add(child.id);

            if (marker.childId && marker.childId !== child.id) {
                const oldChild = data.children.find(c => c.id === marker.childId);
                if (oldChild) {
                    oldChild.currentMarkerId = null;
                    oldChild.placedAt = null;
                    oldChild.state = null;
                    oldChild.shiftFinished = false;
                }
            }

            marker.childId = child.id;
            child.lastMarkerId = child.currentMarkerId;
            child.currentMarkerId = marker.id;
            child.placedAt = Date.now();
            applyStandingState(child, marker);
            placed++;
        }
    });

    if (placed === 0) { notify('مفيش توافق بين الأشخاص والأماكن', 'warning'); return; }

    Storage.saveData(data);
    renderAll();
    notify(`تم وضع ${placed} شخص في أماكنهم`, 'success');
}

// ===== الوضع الجماعي =====
function openBulkPlaceModal() {
    const freeChildren = data.children.filter(c => !c.currentMarkerId);
    if (freeChildren.length === 0) { notify('مفيش أشخاص في الانتظار', 'info'); return; }

    const finishedMarkers = data.markers.filter(m => {
        if (!m.childId) return false;
        const c = data.children.find(ch => ch.id === m.childId);
        return c && c.shiftFinished;
    });
    const emptyMarkers = data.markers.filter(m => !m.childId);
    const allAvailable = [...finishedMarkers, ...emptyMarkers];

    if (allAvailable.length === 0) { notify('مفيش أماكن متاحة', 'warning'); return; }

    const html = freeChildren.map(child => {
        const compatible = allAvailable.filter(m => {
            if (m.type === 'girls' && child.gender !== 'girl') return false;
            if (m.type === 'boys' && child.gender !== 'boy') return false;
            return true;
        });
        const photo = child.photoType === 'icon'
            ? `<span style="font-size:18px">${child.photo}</span>`
            : `<img src="${child.photo}" style="width:28px;height:28px;border-radius:50%;object-fit:cover">`;
        const genderIcon = child.gender === 'girl' ? '🩷' : '💙';
        const markerInfo = compatible.length > 0
            ? `<span class="bulk-compatible">✓ ${compatible.length} أماكن متاحة</span>`
            : `<span class="bulk-incompatible">✕ لا يوجد أماكن متوافقة</span>`;

        return `<label class="bulk-place-item ${compatible.length === 0 ? 'no-match' : ''}">
            <input type="checkbox" class="bulk-cb" value="${child.id}" ${compatible.length === 0 ? 'disabled' : 'checked'}>
            <div class="bulk-place-photo">${photo}</div>
            <div class="bulk-place-info">
                <div class="bulk-place-name">${child.name} ${genderIcon} ${child.badge || ''}</div>
                <div class="bulk-place-status">${markerInfo}</div>
            </div>
        </label>`;
    }).join('');

    document.getElementById('bulkPlaceList').innerHTML = html || '<p class="empty-message">لا يوجد أشخاص في الانتظار</p>';
    document.getElementById('bulkSelectAll').checked = true;
    openModal('bulkPlaceModal');
}
window.openBulkPlaceModal = openBulkPlaceModal;

function toggleBulkSelectAll() {
    const checked = document.getElementById('bulkSelectAll').checked;
    document.querySelectorAll('.bulk-cb:not(:disabled)').forEach(cb => cb.checked = checked);
}
window.toggleBulkSelectAll = toggleBulkSelectAll;

function confirmBulkPlace() {
    const checkedIds = Array.from(document.querySelectorAll('.bulk-cb:checked')).map(cb => cb.value);
    if (checkedIds.length === 0) { notify('اختار شخص واحد على الأقل', 'warning'); return; }

    const finishedMarkers = data.markers.filter(m => {
        if (!m.childId) return false;
        const c = data.children.find(ch => ch.id === m.childId);
        return c && c.shiftFinished;
    });
    const emptyMarkers = data.markers.filter(m => !m.childId);
    const allAvailable = [...finishedMarkers, ...emptyMarkers];

    let placed = 0;
    const usedMarkerIds = new Set();

    checkedIds.forEach(childId => {
        const child = data.children.find(c => c.id === childId);
        if (!child) return;

        let targetMarker = allAvailable.find(m => {
            if (usedMarkerIds.has(m.id)) return false;
            if (m.childId) {
                const c = data.children.find(ch => ch.id === m.childId);
                if (!c || !c.shiftFinished) return false;
            }
            if (m.type === 'girls' && child.gender !== 'girl') return false;
            if (m.type === 'boys' && child.gender !== 'boy') return false;
            return true;
        });

        if (!targetMarker) return;

        if (targetMarker.childId) {
            const oldChild = data.children.find(c => c.id === targetMarker.childId);
            if (oldChild) {
                oldChild.currentMarkerId = null;
                oldChild.placedAt = null;
                oldChild.state = null;
                oldChild.shiftFinished = false;
            }
        }

        targetMarker.childId = child.id;
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = targetMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, targetMarker);
        usedMarkerIds.add(targetMarker.id);
        placed++;
    });

    Storage.saveData(data);
    closeModal('bulkPlaceModal');
    renderAll();
    notify(`تم وضع ${placed} شخص في أماكنهم 👥`, 'success');
}
window.confirmBulkPlace = confirmBulkPlace;

function startSwapTwo() {
    swapMode = true;
    firstSwapMarker = null;
    document.getElementById('swapTwoBtn').style.display = 'none';
    document.getElementById('cancelSwapBtn').style.display = 'inline-flex';
    document.getElementById('swapInfo').style.display = 'block';
    document.getElementById('swapInfo').textContent = 'اختر المكان الأول';
    document.querySelectorAll('.marker').forEach(m => m.classList.add('selecting'));
}

function cancelSwap() {
    swapMode = false;
    firstSwapMarker = null;
    document.getElementById('swapTwoBtn').style.display = 'inline-flex';
    document.getElementById('cancelSwapBtn').style.display = 'none';
    document.getElementById('swapInfo').style.display = 'none';
    document.querySelectorAll('.marker').forEach(m => m.classList.remove('selecting', 'selected-first', 'selected-second'));
}

function handleMarkerClickSwap(markerId) {
    if (!swapMode) return;
    const marker = data.markers.find(m => m.id === markerId);

    if (!firstSwapMarker) {
        firstSwapMarker = marker;
        document.getElementById('swapInfo').textContent = 'اختر المكان الثاني';
        document.querySelector(`[data-marker-id="${markerId}"]`).classList.add('selected-first');
    } else {
        document.querySelector(`[data-marker-id="${markerId}"]`).classList.add('selected-second');
        performSwapTwo(firstSwapMarker, marker);
    }
}

function performSwapTwo(m1, m2) {
    const now = Date.now();
    const c1 = m1.childId ? data.children.find(c => c.id === m1.childId) : null;
    const c2 = m2.childId ? data.children.find(c => c.id === m2.childId) : null;

    // لو الاتنين فاضيين، مفيش حاجة نعملها
    if (!c1 && !c2) { cancelSwap(); renderAll(); return; }

    // لو واحد فاضي، حط التاني في المكان التاني
    if (!c1 && c2) {
        if (!canPlace(c2, m1)) {
            notify(`${c2.name} مش هينفع في ${m1.name || 'المكان'}`, 'warning');
            cancelSwap();
            return;
        }
        m2.childId = null;
        c2.currentMarkerId = m1.id;
        c2.placedAt = Date.now();
        applyStandingState(c2, m1);
        m1.childId = c2.id;
        Storage.saveData(data);
        cancelSwap();
        renderAll();
        notify(`تم نقل ${c2.name} إلى ${m1.name || 'المكان'}`, 'success');
        return;
    }
    if (!c2 && c1) {
        if (!canPlace(c1, m2)) {
            notify(`${c1.name} مش هينفع في ${m2.name || 'المكان'}`, 'warning');
            cancelSwap();
            return;
        }
        m1.childId = null;
        c1.currentMarkerId = m2.id;
        c1.placedAt = Date.now();
        applyStandingState(c1, m2);
        m2.childId = c1.id;
        Storage.saveData(data);
        cancelSwap();
        renderAll();
        notify(`تم نقل ${c1.name} إلى ${m2.name || 'المكان'}`, 'success');
        return;
    }

    // الاتنين موجودين - لو التبديل المباشر ما ينفعش، جرب تبديل مع شخص تالت
    if (canPlace(c1, m2) && canPlace(c2, m1)) {
        // تبديل مباشر
        m1.childId = c2.id;
        m2.childId = c1.id;
        c1.lastMarkerId = c1.currentMarkerId;
        c1.currentMarkerId = m2.id;
        c1.placedAt = now;
        applyStandingState(c1, m2);
        c2.lastMarkerId = c2.currentMarkerId;
        c2.currentMarkerId = m1.id;
        c2.placedAt = now;
        applyStandingState(c2, m1);
        Storage.saveData(data);
        cancelSwap();
        renderAll();
        notify('تم التبديل', 'success');
        return;
    }

    // التبديل المباشر ما ينفعش - جرب تبديل زوجي مع مكان تالت
    let swapped = false;
    for (const m3 of data.markers) {
        if (m3.id === m1.id || m3.id === m2.id) continue;
        const c3 = m3.childId ? data.children.find(c => c.id === m3.childId) : null;

        if (c1 && c3 && canPlace(c1, m3) && canPlace(c3, m1)) {
            if (canPlace(c2, m1)) {
                // c2 → m1, c1 → m3, c3 → m2
                m1.childId = c2.id; c2.currentMarkerId = m1.id; applyStandingState(c2, m1); c2.placedAt = Date.now();
                m3.childId = c1.id; c1.currentMarkerId = m3.id; applyStandingState(c1, m3); c1.placedAt = now;
                m2.childId = c3.id; c3.currentMarkerId = m2.id; applyStandingState(c3, m2); c3.placedAt = Date.now();
                swapped = true;
                break;
            }
        }

        if (c2 && c3 && canPlace(c2, m3) && canPlace(c3, m2)) {
            if (canPlace(c1, m2)) {
                // c1 → m2, c2 → m3, c3 → m1
                m2.childId = c1.id; c1.currentMarkerId = m2.id; applyStandingState(c1, m2); c1.placedAt = Date.now();
                m3.childId = c2.id; c2.currentMarkerId = m3.id; applyStandingState(c2, m3); c2.placedAt = Date.now();
                m1.childId = c3.id; c3.currentMarkerId = m1.id; applyStandingState(c3, m1); c3.placedAt = Date.now();
                swapped = true;
                break;
            }
        }
    }

    if (swapped) {
        Storage.saveData(data);
        cancelSwap();
        renderAll();
        notify('تم التبديل عبر مكان تالت', 'success');
    } else {
        notify('مفيش تبديل ممكن - التوافق مش كافي', 'warning');
        cancelSwap();
    }
}

// ===== العداد التنازلي =====
function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);

    function update() {
        const now = new Date();
        const cairo = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
        const h = cairo.getHours(), m = cairo.getMinutes(), s = cairo.getSeconds();
        const dur = data.settings.scheduleDuration || 120;
        const start = data.settings.scheduleStart || 0;

        const totalMin = h * 60 + m;
        const sinceStart = totalMin - start * 60;
        const inCycle = sinceStart >= 0 ? sinceStart % dur : dur - (Math.abs(sinceStart) % dur);
        let remaining = (dur - inCycle) * 60 - s;
        if (remaining < 0) remaining = 0;

        // تبديل تلقائي لما الوقت يخلص (العداد بيقفز من رقم صغير للوقت الكامل)
        if (lastRemaining > 0 && lastRemaining <= 60 && remaining > lastRemaining) {
            const occupied = data.markers.filter(m => m.childId);
            if (occupied.length >= 2) {
                swapAll();
            }
        }
        lastRemaining = remaining;

        const min = Math.floor(remaining / 60);
        const sec = remaining % 60;
        document.getElementById('countdownTime').textContent = `${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;

        const nextMin = totalMin + (dur - inCycle);
        const nextH = Math.floor(nextMin / 60) % 24;
        const nextM = nextMin % 60;
        const p = nextH >= 12 ? 'م' : 'ص';
        const h12 = nextH === 0 ? 12 : (nextH > 12 ? nextH - 12 : nextH);
        document.getElementById('nextSwapTime').textContent = `${h12}:${String(nextM).padStart(2,'0')} ${p}`;

        const el = document.getElementById('countdownTimer');
        el.classList.remove('warning', 'danger');
        if (remaining <= 30) el.classList.add('danger');
        else if (remaining <= 60) el.classList.add('warning');
    }

    update();
    countdownInterval = setInterval(update, 1000);

    // فحص انتهاء الشيفتات كل دقيقة
    setInterval(checkFinishedShifts, 60000);
}

function checkFinishedShifts() {
    const now = new Date();
    const cairo = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const h = cairo.getHours();
    const m = cairo.getMinutes();

    let changed = false;
    data.children.forEach(child => {
        if (child.breakUntil && child.breakUntil <= Date.now()) {
            // البرิก خلص
            const breakEndTime = Date.now();
            const breakStartTime = breakEndTime - (selectedBreakMinutes * 60000);
            child.breakUntil = null;
            child.breakType = null;
            child.state = null;
            child.placedAt = null;

            // تحديث السجل بالوقت الفعلي
            if (data.breakLog) {
                const logEntry = [...data.breakLog].reverse().find(e => e.childId === child.id && !e.finished);
                if (logEntry) {
                    logEntry.endTimestamp = breakEndTime;
                    logEntry.actualDuration = Math.round((breakEndTime - logEntry.startTimestamp) / 60000);
                    logEntry.finished = true;
                }
            }

            const originalMarkerId = child.breakOriginalMarkerId;
            let placed = false;

            if (originalMarkerId) {
                const originalMarker = data.markers.find(m => m.id === originalMarkerId);
                if (originalMarker) {
                    // لو المكان فاضي، يرجع له مباشرة
                    if (!originalMarker.childId) {
                        child.currentMarkerId = originalMarkerId;
                        child.placedAt = Date.now();
                        originalMarker.childId = child.id;
                        applyStandingState(child, originalMarker);
                        placed = true;
                        notify(`✅ ${child.name} رجع مكانه الأصلي (${originalMarker.name || 'المكان'})`, 'success');
                    } else {
                        // المكان فيه حد (اللي دخل مكانه) - شيله ورجّعه مكانه هو كمان
                        const filler = data.children.find(c => c.id === originalMarker.childId);
                        if (filler && filler.breakOriginalMarkerId) {
                            const fillerOriginal = data.markers.find(m => m.id === filler.breakOriginalMarkerId);
                            if (fillerOriginal && !fillerOriginal.childId) {
                                // مكان الـ filler الأصلي فاضي - رجّعه
                                originalMarker.childId = null;
                                fillerOriginal.childId = filler.id;
                                filler.currentMarkerId = fillerOriginal.id;
                                filler.placedAt = Date.now();
                                filler.breakOriginalMarkerId = null;
                                applyStandingState(filler, fillerOriginal);

                                // رجّع الأول للمكان الأصلي
                                originalMarker.childId = child.id;
                                child.currentMarkerId = originalMarkerId;
                                child.placedAt = Date.now();
                                applyStandingState(child, originalMarker);
                                placed = true;
                                notify(`✅ ${child.name} رجع مكانه - ${filler.name} رجع مكانه`, 'success');
                            } else if (fillerOriginal && fillerOriginal.childId) {
                                // مكان الـ filler مأخوذ - اعمل مكان جديد للـ filler
                                const newMarker = {
                                    id: Storage.generateId(),
                                    name: filler.name,
                                    x: Math.min(95, Math.max(5, fillerOriginal.x + (Math.random() * 10 - 5))),
                                    y: Math.min(95, Math.max(5, fillerOriginal.y + (Math.random() * 10 + 5))),
                                    type: fillerOriginal.type,
                                    positionType: fillerOriginal.positionType,
                                    childId: filler.id,
                                    canBeEmpty: true
                                };
                                data.markers.push(newMarker);
                                filler.currentMarkerId = newMarker.id;
                                filler.placedAt = Date.now();
                                filler.breakOriginalMarkerId = null;
                                applyStandingState(filler, newMarker);

                                // رجّع الأول للمكان الأصلي
                                originalMarker.childId = child.id;
                                child.currentMarkerId = originalMarkerId;
                                child.placedAt = Date.now();
                                applyStandingState(child, originalMarker);
                                placed = true;
                                notify(`✅ ${child.name} رجع مكانه - ${filler.name} اتحول لمكان جديد`, 'success');
                            } else {
                                // الـ filler ماعندوش مكان أصلي - حطه في مكان فاضي
                                filler.currentMarkerId = null;
                                filler.placedAt = null;
                                filler.state = null;
                                filler.breakOriginalMarkerId = null;

                                originalMarker.childId = child.id;
                                child.currentMarkerId = originalMarkerId;
                                child.placedAt = Date.now();
                                applyStandingState(child, originalMarker);
                                placed = true;
                                notify(`✅ ${child.name} رجع مكانه - ${filler.name} في الانتظار`, 'success');
                            }
                        } else {
                            // الـ filler ماعندوش مكان أصلي
                            if (filler) {
                                filler.breakOriginalMarkerId = null;
                                filler.currentMarkerId = null;
                                filler.placedAt = null;
                                filler.state = null;
                            }
                            originalMarker.childId = child.id;
                            child.currentMarkerId = originalMarkerId;
                            child.placedAt = Date.now();
                            applyStandingState(child, originalMarker);
                            placed = true;
                            notify(`✅ ${child.name} رجع مكانه`, 'success');
                        }
                    }
                }
            }

            // لو مكانش يرجع لأصله، حاول مكان فاضي
            if (!placed) {
                const emptySpot = data.markers.find(m => {
                    if (m.childId) return false;
                    if (!canPlace(child, m)) return false;
                    return true;
                });

                if (emptySpot) {
                    child.currentMarkerId = emptySpot.id;
                    child.placedAt = Date.now();
                    emptySpot.childId = child.id;
                    applyStandingState(child, emptySpot);
                    placed = true;
                    notify(`✅ ${child.name} رجع من البريك على ${emptySpot.name || 'مكان جديد'}`, 'success');
                }
            }

            if (!placed) {
                child.currentMarkerId = null;
                child.lastMarkerId = null;
                notify(`✅ ${child.name} خلص البريك - في الانتظار`, 'info');
            }

            child.breakOriginalMarkerId = null;
            changed = true;
        }

        if (child.currentMarkerId) {
            if (child.shiftEnd !== null && child.shiftEnd !== undefined) {
                if (h >= child.shiftEnd) {
                    if (!child.shiftFinished) {
                        child.shiftFinished = true;
                        changed = true;
                        notify(`⏰ ${child.name} خلص شيفتو`, 'warning');

                        // حاول يلاقي مكان فاضي أو حد خلص شيفتو
                        const emptyMarker = data.markers.find(m => {
                            if (m.childId) return false;
                            if (m.type === 'girls' && child.gender !== 'girl') return false;
                            if (m.type === 'boys' && child.gender !== 'boy') return false;
                            return true;
                        });
                        if (emptyMarker) {
                            const oldMarkerId = child.currentMarkerId;
                            const oldMarker = oldMarkerId ? data.markers.find(m => m.id === oldMarkerId) : null;
                            if (oldMarker) oldMarker.childId = null;
                            child.currentMarkerId = emptyMarker.id;
                            child.placedAt = Date.now();
                            child.shiftFinished = false;
                            emptyMarker.childId = child.id;
                            applyStandingState(child, emptyMarker);
                            notify(`✅ ${child.name} نزل على ${emptyMarker.name || 'المكان'} بعد ما خلص شيفتو`, 'success');
                        }
                    }
                }
            }

            if (child.state === 'standing') {
                if (!child.standingSince) {
                    child.standingSince = Date.now();
                    changed = true;
                }
                const stoodMinutes = (Date.now() - child.standingSince) / 60000;
                if (stoodMinutes >= 120 && !child.standingWarning) {
                    child.standingWarning = true;
                    changed = true;

                    // حاول تنقله تلقائياً لمكان قاعدة فاضي
                    const oldMarker = child.currentMarkerId ? data.markers.find(m => m.id === child.currentMarkerId) : null;
                    const sittingSpot = data.markers.find(m => {
                        if (m.positionType === 'standing') return false;
                        if (m.childId) return false;
                        if (!canPlace(child, m)) return false;
                        return true;
                    });

                    if (sittingSpot && oldMarker) {
                        oldMarker.childId = null;
                        sittingSpot.childId = child.id;
                        child.lastMarkerId = child.currentMarkerId;
                        child.currentMarkerId = sittingSpot.id;
                        child.placedAt = Date.now();
                        child.standingSince = null;
                        child.standingWarning = false;
                        child.state = 'sitting';
                        notify(`✅ تم نقل ${child.name} من الوقوف لمكان قاعدة (${sittingSpot.name || 'المكان'})`, 'success');
                    } else {
                        notify(`⚠️ ${child.name} واقف من ساعتين! لازم يتنقل لمكان قاعدة`, 'warning');
                    }
                }
            } else if (child.state === 'sitting') {
                if (child.standingSince) {
                    child.standingSince = null;
                    child.standingWarning = false;
                    changed = true;
                }
            }
        }
    });
    if (changed) {
        Storage.saveData(data);
        renderAll();
    }
}

// ===== التبويبات =====
function switchTab(tab) {
    document.querySelectorAll('.panel-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
    const contentId = 'tab' + tab.charAt(0).toUpperCase() + tab.slice(1);
    document.getElementById(contentId)?.classList.add('active');
}
window.switchTab = switchTab;

function toggleWaitingList() {
    const list = document.getElementById('waitingList');
    const arrow = document.getElementById('waitingArrow');
    if (list) list.classList.toggle('show');
    if (arrow) arrow.textContent = list.classList.contains('show') ? '▼' : '◀';
}
window.toggleWaitingList = toggleWaitingList;

// ===== الإعدادات =====
function applySettings() {
    data.settings.scheduleDuration = parseInt(document.getElementById('scheduleDuration').value) || 120;
    data.settings.scheduleStart = parseInt(document.getElementById('scheduleStart').value) || 0;
    Storage.saveData(data);
    notify('تم حفظ الإعدادات', 'success');
}

function saveNotes() {
    data.notes = document.getElementById('notesTextarea').value;
    Storage.saveData(data);
    notify('تم حفظ الملاحظات', 'success');
}

function saveManagers() {
    data.shiftManagers = {
        morning: document.getElementById('morningManager').value,
        evening: document.getElementById('eveningManager').value,
        night: document.getElementById('nightManager').value
    };
    Storage.saveData(data);
    notify('تم حفظ المسؤولين', 'success');
}

// ===== المناوبات =====
function addMemberToShift(shiftId) {
    const shift = data.shifts[shiftId];
    if (!shift) return;

    const currentIds = shift.memberIds || [];
    const available = data.children.filter(c => !currentIds.includes(c.id));

    if (available.length === 0) { notify('مفيش أشخاص متاحين', 'info'); return;

    }

    // نافذة بسيطة لاختيار الأعضاء
    let html = '<div class="members-select">';
    available.forEach(c => {
        html += `<label class="member-option">
            <input type="checkbox" value="${c.id}" class="member-cb">
            <span>${c.photoType === 'icon' ? c.photo : (c.gender === 'girl' ? '👧' : '👦')}</span>
            <span>${c.name}</span>
        </label>`;
    });
    html += '</div>';

    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `<div class="modal-content" style="max-width:350px">
        <h3>إضافة أعضاء للمناوبة</h3>
        ${html}
        <div class="form-actions">
            <button class="btn btn-primary" onclick="confirmAddMembers('${shiftId}', this)">إضافة</button>
            <button class="btn btn-secondary" onclick="this.closest('.modal').remove()">إلغاء</button>
        </div>
    </div>`;
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    document.body.appendChild(modal);
}

function confirmAddMembers(shiftId, btn) {
    const modal = btn.closest('.modal');
    const checked = modal.querySelectorAll('.member-cb:checked');
    const shift = data.shifts[shiftId];
    checked.forEach(cb => {
        if (!shift.memberIds.includes(cb.value)) shift.memberIds.push(cb.value);
        const child = data.children.find(c => c.id === cb.value);
        if (child) child.shiftId = shiftId;
    });
    Storage.saveData(data);
    modal.remove();
    renderAll();
    notify(`تم إضافة ${checked.length} عضو`, 'success');
}
window.confirmAddMembers = confirmAddMembers;

function removeMemberFromShift(shiftId, childId) {
    const shift = data.shifts[shiftId];
    if (shift) shift.memberIds = shift.memberIds.filter(id => id !== childId);
    const child = data.children.find(c => c.id === childId);
    if (child) child.shiftId = null;
    Storage.saveData(data);
    renderAll();
}
window.removeMemberFromShift = removeMemberFromShift;

function markShiftMemberReady(shiftId, childId) {
    const child = data.children.find(c => c.id === childId);
    if (!child) return;

    // لو الشيفت لسه ما خلصش، مينفعش ينزل
    if (!child.shiftFinished) {
        notify(`⚠️ ${child.name} لسه شغالة في شيفتها - لسه ما خلصش`, 'warning');
        return;
    }

    // لو في مكان، نشيله
    if (child.currentMarkerId) {
        const marker = data.markers.find(m => m.id === child.currentMarkerId);
        if (marker) marker.childId = null;
        child.currentMarkerId = null;
        child.placedAt = null;
        child.state = null;
    }

    // الأولوية: أماكن حد خلص شيفتو (متوافقة مع الجنس)
    const finishedMarker = data.markers.find(m => {
        if (!m.childId || m.childId === childId) return false;
        const c = data.children.find(ch => ch.id === m.childId);
        if (!c || !c.shiftFinished) return false;
        if (m.type === 'girls' && child.gender !== 'girl') return false;
        if (m.type === 'boys' && child.gender !== 'boy') return false;
        return true;
    });

    if (finishedMarker) {
        const oldChild = data.children.find(c => c.id === finishedMarker.childId);
        if (oldChild) {
            oldChild.currentMarkerId = null;
            oldChild.placedAt = null;
            oldChild.state = null;
            oldChild.shiftFinished = false;
        }
        finishedMarker.childId = child.id;
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = finishedMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, finishedMarker);
        Storage.saveData(data);
        renderAll();
        notify(`${child.name} بدل ${oldChild?.name || 'الشخص المنتهي'} 🔄`, 'success');
        return;
    }

    // بعدين أماكن فاضية
    const emptyMarker = data.markers.find(m => {
        if (m.childId) return false;
        if (m.type === 'girls' && child.gender !== 'girl') return false;
        if (m.type === 'boys' && child.gender !== 'boy') return false;
        return true;
    });

    if (emptyMarker) {
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = emptyMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, emptyMarker);
        emptyMarker.childId = child.id;
        Storage.saveData(data);
        renderAll();
        notify(`${child.name} نزل على ${emptyMarker.name || 'المكان'}`, 'success');
        return;
    }

    // لو مفيش مكان فاضي ولا حد خلص شيفتو → أنشئ مكان "مرور" تلقائي
    // شوف لو في "مرور" موجود خلاص
    let transitMarker = data.markers.find(m => m.name === 'مرور');
    if (transitMarker) {
        // لو فيه حد في "مرور" خلص شيفتو، نشيله
        if (transitMarker.childId && transitMarker.childId !== childId) {
            const oldOccupant = data.children.find(c => c.id === transitMarker.childId);
            if (oldOccupant) {
                oldOccupant.currentMarkerId = null;
                oldOccupant.placedAt = null;
                oldOccupant.state = null;
            }
        }
        transitMarker.childId = child.id;
        child.lastMarkerId = null;
        child.currentMarkerId = transitMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, transitMarker);
    } else {
        // أنشئ مكان "مرور" جديد (مختلط - ينفع لـ بنات وولاد)
        transitMarker = {
            id: Storage.generateId(),
            name: 'مرور',
            x: 5,
            y: 5,
            type: 'mixed',
            positionType: 'sitting',
            childId: child.id,
            canBeEmpty: true
        };
        data.markers.push(transitMarker);
        child.lastMarkerId = null;
        child.currentMarkerId = transitMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, transitMarker);
    }

    Storage.saveData(data);
    renderAll();
    notify(`${child.name} نزل على مكان "مرور" 🔄`, 'success');
}
window.markShiftMemberReady = markShiftMemberReady;

function updateShiftTime(shiftId, type, value) {
    const shift = data.shifts[shiftId];
    if (!shift) return;
    const hour = parseInt(value);
    if (type === 'start') {
        shift.startTime = hour;
    } else {
        shift.endTime = hour;
    }
    Storage.saveData(data);
    renderAll();
    notify(`تم تعديل وقت ${shift.name} إلى ${shift.startTime}:00 - ${shift.endTime}:00`, 'success');
}
window.updateShiftTime = updateShiftTime;

function deleteShift(shiftId) {
    if (['morning', 'evening', 'night'].includes(shiftId)) { notify('لا يمكن حذف المناوبات الافتراضية', 'error'); return; }
    delete data.shifts[shiftId];
    Storage.saveData(data);
    renderAll();
}
window.deleteShift = deleteShift;

function addNewShift() {
    const name = prompt('اسم المناوبة:');
    if (!name) return;
    const start = parseInt(prompt('وقت البداية (0-23):'));
    const end = parseInt(prompt('وقت النهاية (0-23):'));
    if (isNaN(start) || isNaN(end)) return;

    data.shifts['shift_' + Date.now()] = { id: 'shift_' + Date.now(), name, startTime: start, endTime: end, memberIds: [] };
    Storage.saveData(data);
    renderAll();
    notify(`تم إضافة مناوبة "${name}"`, 'success');
}
window.addNewShift = addNewShift;

// ===== القوالب =====
function openSaveTemplateModal() {
    if (data.markers.length === 0) { notify('مفيش أماكن', 'warning'); return; }
    document.getElementById('templateName').value = '';
    document.getElementById('templatePreview').innerHTML = data.markers.map(m =>
        `<div style="padding:5px;background:var(--bg-tertiary);border-radius:4px;font-size:12px">${m.name || 'مكان'} (${m.type === 'girls' ? 'بنات' : m.type === 'boys' ? 'أولاد' : 'مختلط'})</div>`
    ).join('');
    openModal('templateModal');
}

function saveTemplate(e) {
    e.preventDefault();
    const name = document.getElementById('templateName').value.trim();
    if (!name) return;
    const templates = Storage.loadTemplates();
    templates.push({ id: Storage.generateId(), name, markers: data.markers.map(m => ({ name: m.name, x: m.x, y: m.y, type: m.type, positionType: m.positionType })) });
    Storage.saveTemplates(templates);
    closeModal('templateModal');
    notify('تم حفظ القالب', 'success');
}

function loadTemplateList() {
    const templates = Storage.loadTemplates();
    const el = document.getElementById('templatesList');
    if (templates.length === 0) { el.innerHTML = '<div class="templates-empty">لا توجد قوالب</div>'; return; }
    el.innerHTML = templates.map(t => `
        <div class="template-item">
            <div class="template-item-info">
                <div class="template-item-name">${t.name}</div>
                <div class="template-item-count">${t.markers.length} أماكن</div>
            </div>
            <div class="template-item-actions">
                <button class="template-item-btn load" onclick="loadTemplate('${t.id}')" title="تحميل">✓</button>
                <button class="template-item-btn delete" onclick="deleteTemplate('${t.id}')" title="حذف">✕</button>
            </div>
        </div>
    `).join('');
}
window.loadTemplateList = loadTemplateList;

function loadTemplate(id) {
    const templates = Storage.loadTemplates();
    const t = templates.find(x => x.id === id);
    if (!t) return;
    if (!confirm('سيتم استبدال جميع الأماكن الحالية. متأكد؟')) return;
    data.markers = t.markers.map(m => ({ id: Storage.generateId(), ...m, childId: null }));
    Storage.saveData(data);
    renderAll();
    loadTemplateList();
    notify(`تم تحميل "${t.name}"`, 'success');
}
window.loadTemplate = loadTemplate;

function deleteTemplate(id) {
    if (!confirm('حذف القالب؟')) return;
    const templates = Storage.loadTemplates().filter(t => t.id !== id);
    Storage.saveTemplates(templates);
    loadTemplateList();
    notify('تم الحذف', 'success');
}
window.deleteTemplate = deleteTemplate;

// ===== قوالب الأشخاص =====
function openSavePeopleTemplateModal() {
    if (data.children.length === 0) { notify('مفيش أشخاص', 'warning'); return; }
    document.getElementById('peopleTemplateName').value = '';
    document.getElementById('peopleCheckboxes').innerHTML = data.children.map(c => `
        <label class="people-checkbox-item">
            <input type="checkbox" name="peopleCheckbox" value="${c.id}" checked>
            <span>${c.photoType === 'icon' ? c.photo : (c.gender === 'girl' ? '👧' : '👦')}</span>
            <span>${c.name}</span>
        </label>
    `).join('');
    openModal('peopleTemplateModal');
}

function savePeopleTemplate(e) {
    e.preventDefault();
    const name = document.getElementById('peopleTemplateName').value.trim();
    if (!name) return;
    const ids = Array.from(document.querySelectorAll('input[name="peopleCheckbox"]:checked')).map(cb => cb.value);
    const people = data.children.filter(c => ids.includes(c.id)).map(c => ({ name: c.name, gender: c.gender, photo: c.photo, photoType: c.photoType }));
    const templates = Storage.loadPeopleTemplates();
    templates.push({ id: Storage.generateId(), name, people });
    Storage.savePeopleTemplates(templates);
    closeModal('peopleTemplateModal');
    notify('تم حفظ القالب', 'success');
}

function loadPeopleTemplateList() {
    const templates = Storage.loadPeopleTemplates();
    const el = document.getElementById('peopleTemplatesList');
    if (templates.length === 0) { el.innerHTML = '<div class="templates-empty">لا توجد قوالب</div>'; return; }
    el.innerHTML = templates.map(t => `
        <div class="template-item">
            <div class="template-item-info">
                <div class="template-item-name">${t.name}</div>
                <div class="template-item-count">${t.people.length} أشخاص</div>
            </div>
            <div class="template-item-actions">
                <button class="template-item-btn load" onclick="loadPeopleTemplate('${t.id}')" title="تحميل">✓</button>
                <button class="template-item-btn delete" onclick="deletePeopleTemplate('${t.id}')" title="حذف">✕</button>
            </div>
        </div>
    `).join('');
}

function loadPeopleTemplate(id) {
    const templates = Storage.loadPeopleTemplates();
    const t = templates.find(x => x.id === id);
    if (!t) return;
    t.people.forEach(p => {
        const exists = data.children.some(c => c.name === p.name && c.gender === p.gender);
        if (!exists) {
            data.children.push({ id: Storage.generateId(), name: p.name, gender: p.gender, photo: p.photo, photoType: p.photoType, currentMarkerId: null, lastMarkerId: null, state: null, placedAt: null, shiftStart: null, shiftEnd: null, shiftId: null, badge: '', standingWarning: false, standingSince: null, breakOriginalMarkerId: null, breakSchedule: null, shiftFinished: false });
        }
    });
    Storage.saveData(data);
    renderAll();
    loadPeopleTemplateList();
    notify(`تم تحميل "${t.name}"`, 'success');
}
window.loadPeopleTemplate = loadPeopleTemplate;

function deletePeopleTemplate(id) {
    if (!confirm('حذف القالب؟')) return;
    const templates = Storage.loadPeopleTemplates().filter(t => t.id !== id);
    Storage.savePeopleTemplates(templates);
    loadPeopleTemplateList();
}
window.deletePeopleTemplate = deletePeopleTemplate;

// ===== جدول المناوبات =====
function showSchedule() {
    if (data.markers.length === 0) { notify('مفيش أماكن', 'info'); return; }

    const dur = data.settings.scheduleDuration || 120;
    const start = data.settings.scheduleStart || 0;
    const hours = parseInt(localStorage.getItem('scheduleHours')) || 5;
    const sorted = [...data.markers].sort((a, b) => a.name.localeCompare(b.name, 'ar') || a.x - b.x);
    const rows = [];

    const state = {};
    data.children.forEach(c => {
        if (c.currentMarkerId) {
            state[c.id] = { markerId: c.currentMarkerId, lastMarkerId: c.lastMarkerId || null, onBreak: false, breakInfo: '' };
        }
    });

    function markerOccupant(markerId, excludeChildId) {
        for (const [cId, s] of Object.entries(state)) {
            if (s.markerId === markerId && cId !== excludeChildId) return cId;
        }
        return null;
    }

    function isChildOnBreak(child, hour24, minute) {
        if (!child.breakSchedule) return false;
        const bs = child.breakSchedule;
        const bStartMin = bs.startTime * 60 + bs.startMinute;
        const curMin = hour24 * 60 + minute;
        const bEndMin = bStartMin + bs.duration;
        if (bEndMin <= 24 * 60) {
            return curMin >= bStartMin && curMin < bEndMin;
        }
        return curMin >= bStartMin || curMin < (bEndMin % (24 * 60));
    }

    function simulateBreaks(hour24, minute) {
        const onBreakNow = [];
        Object.entries(state).forEach(([cId, s]) => {
            if (s.onBreak) return;
            const child = data.children.find(c => c.id === cId);
            if (!child) return;
            if (isChildOnBreak(child, hour24, minute)) {
                onBreakNow.push({ childId: cId, markerId: s.markerId });
            }
        });

        if (onBreakNow.length === 0) return;

        const breakSpot = sorted.find(m => m.canBeEmpty !== false && !markerOccupant(m.id));
        if (!breakSpot) return;

        onBreakNow.forEach(({ childId, markerId }) => {
            const child = data.children.find(c => c.id === childId);
            if (!child) return;

            state[childId].onBreak = true;
            state[childId].breakInfo = '☕ بريك';

            const fromIdx = sorted.findIndex(m => m.id === markerId);
            if (fromIdx <= 0) {
                state[childId].markerId = breakSpot.id;
                return;
            }

            const prevIdx = fromIdx - 1;
            const prevMarker = sorted[prevIdx];
            const prevOccupantId = markerOccupant(prevMarker.id, childId);

            if (prevOccupantId && state[prevOccupantId]) {
                state[prevOccupantId].markerId = markerId;
                state[prevOccupantId].lastMarkerId = prevMarker.id;
                state[childId].markerId = breakSpot.id;
                state[childId].lastMarkerId = markerId;
            } else {
                state[childId].markerId = breakSpot.id;
                state[childId].lastMarkerId = markerId;
            }
        });
    }

    function simulateReturnFromBreak(hour24, minute) {
        Object.entries(state).forEach(([cId, s]) => {
            if (!s.onBreak) return;
            const child = data.children.find(c => c.id === cId);
            if (!child) return;
            if (!isChildOnBreak(child, hour24, minute)) {
                s.onBreak = false;
                s.breakInfo = '';
            }
        });
    }

    function simulateSwap() {
        const n = sorted.length;
        function findNextForChild(child, fromIdx, skipIds) {
            for (let offset = 1; offset < n; offset++) {
                const idx = (fromIdx + offset) % n;
                const candidate = sorted[idx];
                if (skipIds.has(candidate.id)) continue;
                if (!canPlace(child, candidate)) continue;
                const s = state[child.id];
                if (s && candidate.id === s.lastMarkerId) continue;
                return candidate;
            }
            for (let offset = 1; offset < n; offset++) {
                const idx = (fromIdx + offset) % n;
                const candidate = sorted[idx];
                if (skipIds.has(candidate.id)) continue;
                if (!canPlace(child, candidate)) continue;
                return candidate;
            }
            return null;
        }

        const plan = {};
        const usedTargets = new Set();

        for (const m of sorted) {
            const entry = Object.entries(state).find(([_, s]) => s.markerId === m.id);
            if (!entry) continue;
            const [cId, s] = entry;
            if (s.onBreak) continue;
            const child = data.children.find(c => c.id === cId);
            if (!child) continue;
            const fromIdx = sorted.indexOf(m);
            const target = findNextForChild(child, fromIdx, usedTargets);
            if (!target) continue;
            plan[cId] = target.id;
            usedTargets.add(target.id);
        }

        let changed = true;
        while (changed) {
            changed = false;
            for (const childId of Object.keys(plan)) {
                const markerId = plan[childId];
                const occupantId = markerOccupant(markerId, childId);
                if (occupantId && !plan[occupantId]) {
                    delete plan[childId];
                    usedTargets.delete(markerId);
                    changed = true;
                }
            }
        }

        let mfChanged = true;
        while (mfChanged) {
            mfChanged = false;
            for (const m of sorted) {
                if (m.canBeEmpty !== false) continue;
                const occ = Object.entries(state).find(([_, s]) => s.markerId === m.id && !s.onBreak)?.[0];
                if (!occ || !plan[occ]) continue;
                const movingIn = Object.values(plan).includes(m.id);
                if (!movingIn) {
                    delete plan[occ];
                    usedTargets.delete(m.id);
                    mfChanged = true;
                }
            }
        }

        if (Object.keys(plan).length === 0) {
            const entries = Object.entries(state).filter(([_, s]) => !s.onBreak);
            if (entries.length >= 2) {
                const used = new Set();
                for (let i = 0; i < entries.length; i++) {
                    if (used.has(entries[i][0])) continue;
                    const childA = data.children.find(c => c.id === entries[i][0]);
                    if (!childA) continue;
                    const markerA = sorted.find(m => m.id === state[entries[i][0]].markerId);
                    for (let j = i + 1; j < entries.length; j++) {
                        if (used.has(entries[j][0])) continue;
                        const childB = data.children.find(c => c.id === entries[j][0]);
                        if (!childB) continue;
                        const markerB = sorted.find(m => m.id === state[entries[j][0]].markerId);
                        if (markerA && markerB && canPlace(childA, markerB) && canPlace(childB, markerA)) {
                            const tmpA = state[entries[i][0]].markerId;
                            const tmpB = state[entries[j][0]].markerId;
                            state[entries[i][0]].markerId = tmpB;
                            state[entries[j][0]].markerId = tmpA;
                            state[entries[i][0]].lastMarkerId = tmpA;
                            state[entries[j][0]].lastMarkerId = tmpB;
                            used.add(entries[i][0]);
                            used.add(entries[j][0]);
                            break;
                        }
                    }
                }
            }
            return;
        }

        for (const [childId, targetId] of Object.entries(plan)) {
            const s = state[childId];
            if (!s) continue;
            const oldMarkerId = s.markerId;
            const oldOccupant = markerOccupant(targetId, childId);
            s.lastMarkerId = oldMarkerId;
            s.markerId = targetId;
            if (oldOccupant && state[oldOccupant] && !plan[oldOccupant]) {
                const prevOld = state[oldOccupant].markerId;
                state[oldOccupant].markerId = oldMarkerId;
                state[oldOccupant].lastMarkerId = prevOld;
            }
        }

        sorted.forEach(m => {
            if (m.canBeEmpty === false && !markerOccupant(m.id)) {
                const filler = Object.entries(state).find(([cId, s]) => {
                    if (s.onBreak) return false;
                    const c = data.children.find(ch => ch.id === cId);
                    if (!c) return false;
                    if (!canPlace(c, m)) return false;
                    const src = sorted.find(sm => sm.id === s.markerId);
                    return src && src.canBeEmpty !== false;
                });
                if (filler) {
                    const oldM = filler[1].markerId;
                    filler[1].lastMarkerId = oldM;
                    filler[1].markerId = m.id;
                }
            }
        });
    }

    const swapInterval = Math.max(1, dur / 60);

    for (let h = 0; h < hours; h++) {
        const hour24 = (start + h) % 24;
        const p = hour24 >= 12 ? 'م' : 'ص';
        const h12 = hour24 === 0 ? 12 : (hour24 > 12 ? hour24 - 12 : hour24);
        const time = `${h12}:00 ${p}`;

        simulateReturnFromBreak(hour24, 0);
        simulateBreaks(hour24, 0);

        if (h > 0 && h % swapInterval === 0) {
            simulateSwap();
        }

        const cells = sorted.map(m => {
            const entry = Object.entries(state).find(([_, s]) => s.markerId === m.id);
            const child = entry ? data.children.find(c => c.id === entry[0]) : null;
            const isOnBreak = entry ? state[entry[0]].onBreak : false;
            return { child, isStanding: m.positionType === 'standing', isOnBreak };
        });

        rows.push({ time, cells });
    }

    let html = `<div style="margin-bottom:15px;padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);font-size:13px">
        <strong>${hours} ساعات - كل ${dur} دقيقة تبديل</strong></div>`;

    const hasBreaks = data.children.some(c => c.breakSchedule);
    if (hasBreaks) {
        html += `<div style="margin-bottom:15px;padding:8px 12px;background:rgba(139,92,246,0.1);border:1px solid rgba(139,92,246,0.3);border-radius:var(--radius);font-size:12px">
            ☕ البريكات المجدولة: ${data.children.filter(c => c.breakSchedule).map(c => {
                const bs = c.breakSchedule;
                const p = bs.startTime >= 12 ? 'م' : 'ص';
                const h = bs.startTime === 0 ? 12 : (bs.startTime > 12 ? bs.startTime - 12 : bs.startTime);
                return `<strong>${c.name}</strong> ${h}:${String(bs.startMinute).padStart(2,'0')} ${p} (${bs.duration}د)`;
            }).join(' | ')}
        </div>`;
    }

    html += '<table class="schedule-table"><thead><tr><th>الوقت</th>';
    sorted.forEach((m, i) => { html += `<th>${m.name || 'مكان ' + (i+1)}</th>`; });
    html += '</tr></thead><tbody>';

    rows.forEach(row => {
        html += `<tr><td style="font-weight:600">${row.time}</td>`;
        row.cells.forEach(cell => {
            if (cell.child) {
                if (cell.isOnBreak) {
                    html += `<td><div class="schedule-cell break-cell">☕ ${cell.child.name}<br><small>بريك</small></div></td>`;
                } else {
                    const cls = cell.isStanding ? 'standing' : 'sitting';
                    html += `<td><div class="schedule-cell ${cls}">${cell.child.name}</div></td>`;
                }
            } else {
                html += '<td><div class="schedule-cell empty">—</div></td>';
            }
        });
        html += '</tr>';
    });

    html += '</tbody></table>';

    document.getElementById('scheduleContent').innerHTML = html;
    openModal('scheduleModal');
}
window.showSchedule = showSchedule;

function setScheduleHours(h) {
    localStorage.setItem('scheduleHours', h.toString());
    document.querySelectorAll('.hour-btn').forEach(b => { b.classList.toggle('active', parseInt(b.dataset.hours) === h); });
    showSchedule();
}
window.setScheduleHours = setScheduleHours;

// ===== المسح =====
function clearAll() {
    if (!confirm('هل أنت متأكد من مسح كل البيانات؟')) return;
    data = {
        markers: [], children: [],
        settings: { scheduleDuration: 120, scheduleStart: 0 },
        shiftManagers: { morning: '', evening: '', night: '' },
        notes: '',
        shifts: {
            morning: { id: 'morning', name: 'الصباحي', startTime: 8, endTime: 14, memberIds: [] },
            evening: { id: 'evening', name: 'المسائي', startTime: 14, endTime: 22, memberIds: [] },
            night: { id: 'night', name: 'الليلي', startTime: 22, endTime: 8, memberIds: [] }
        }
    };
    Storage.saveData(data);
    renderAll();
    notify('تم مسح كل البيانات', 'success');
}

// ===== helpers =====
function to12Hour(h24) {
    const p = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12; if (h12 === 0) h12 = 12;
    return { hour: h12, period: p };
}

function formatDuration(placedAt) {
    if (!placedAt) return '';
    const diff = Date.now() - placedAt;
    const mins = Math.floor(diff / 60000);
    const hrs = Math.floor(mins / 60);
    return hrs > 0 ? `${hrs}س ${mins % 60}د` : `${mins}د`;
}

function openModal(id) { document.getElementById(id)?.classList.add('active'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('active'); }
window.closeModal = closeModal;

function notify(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `notification notification-${type}`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => { el.style.animation = 'slideUp .3s'; setTimeout(() => el.remove(), 300); }, 2500);
}
window.notify = notify;

function loadIcons(gender) {
    const grid = document.getElementById('iconsGrid');
    const icons = gender === 'girl' ? ['👧', '👩‍🦰', '👩‍🦱', '👩', '🙆‍♀️', '💃'] : ['👦', '👨‍🦰', '👨‍🦱', '👨', '🙆‍♂️', '🕺'];
    grid.innerHTML = icons.map(i => `<div class="icon-option" onclick="selectIcon(this, '${i}')">${i}</div>`).join('');
    grid.style.display = document.querySelector('input[name="photoOption"][value="icon"]')?.checked ? 'grid' : 'none';
}

function selectIcon(el, icon) {
    document.querySelectorAll('.icon-option').forEach(o => o.classList.remove('selected'));
    el.classList.add('selected');
    document.getElementById('photoPreview').innerHTML = `<span style="font-size:50px">${icon}</span>`;
}
window.selectIcon = selectIcon;

function updateMarkerChildSelect(selectedId) {
    const sel = document.getElementById('markerChild');
    sel.innerHTML = '<option value="">-- لا يوجد --</option>';
    data.children.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        // علامة ✓ لو الشخص في مكان فعلاً، مفيش علامة لو مش في مكان
        const onMap = c.currentMarkerId ? ' ✓' : '';
        const markerName = c.currentMarkerId ? (() => {
            const m = data.markers.find(mk => mk.id === c.currentMarkerId);
            return m ? ` (${m.name || 'مكان'})` : '';
        })() : '';
        opt.textContent = `${c.name}${onMap}${markerName}`;
        if (c.id === selectedId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function updateChildMarkerSelect(selectedId, gender) {
    const sel = document.getElementById('childMarker');
    sel.innerHTML = '<option value="">-- بدون مكان --</option>';
    data.markers.forEach(m => {
        if (m.type !== 'mixed' && ((m.type === 'girls' && gender !== 'girl') || (m.type === 'boys' && gender !== 'boy'))) return;
        if (m.childId && m.childId !== selectedId) return;
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = `${m.name || 'مكان'} (${m.type === 'girls' ? 'بنات' : m.type === 'boys' ? 'أولاد' : 'مختلط'}) - ${m.childId === selectedId ? 'أنت هنا' : 'فاضي'}`;
        if (m.id === selectedId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function updateManagerSelects() {
    const selIds = ['morningManager', 'eveningManager', 'nightManager'];
    selIds.forEach(id => {
        const sel = document.getElementById(id);
        sel.innerHTML = '<option value="">-- اختر المسؤول --</option>';
        data.children.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id; opt.textContent = c.name;
            sel.appendChild(opt);
        });
    });
    if (data.shiftManagers) {
        document.getElementById('morningManager').value = data.shiftManagers.morning || '';
        document.getElementById('eveningManager').value = data.shiftManagers.evening || '';
        document.getElementById('nightManager').value = data.shiftManagers.night || '';
    }
}

function initDarkMode() {
    const saved = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
    });
}

// ===== العرض الرئيسي =====
function renderAll() {
    renderMarkers();
    renderChildrenList();
    renderWaitingList();
    renderShiftsManagement();
    loadTemplateList();
    loadPeopleTemplateList();
    updateManagerSelects();
    document.getElementById('notesTextarea').value = data.notes || '';
    document.getElementById('scheduleDuration').value = data.settings.scheduleDuration || 120;
    document.getElementById('scheduleStart').value = data.settings.scheduleStart || 0;
}

function renderMarkers() {
    const layer = document.getElementById('markersLayer');
    layer.innerHTML = '';

    data.markers.forEach(marker => {
        const div = document.createElement('div');
        const isTransit = marker.name === 'مرور';
        div.className = `marker ${marker.type || 'mixed'} ${marker.childId ? '' : 'empty'} ${isTransit ? 'transit-marker' : ''}`;
        div.style.left = `${marker.x}%`;
        div.style.top = `${marker.y}%`;
        div.dataset.markerId = marker.id;

        if (marker.childId) {
            const child = data.children.find(c => c.id === marker.childId);
            if (child) {
                // صورة او ايقونة الشخص
                if (child.photoType === 'icon') {
                    const span = document.createElement('span');
                    span.className = 'marker-child-icon';
                    span.textContent = child.photo;
                    div.appendChild(span);
                } else {
                    const img = document.createElement('img');
                    img.src = child.photo; img.className = 'marker-child-photo'; img.alt = child.name;
                    div.appendChild(img);
                }
                // اللقب
                if (child.badge) {
                    const b = document.createElement('div');
                    b.className = 'marker-badge'; b.textContent = child.badge;
                    div.appendChild(b);
                }
                // تنبيه لو خلص شيفتو
                if (child.shiftFinished) {
                    div.classList.add('shift-finished');
                    const alert = document.createElement('div');
                    alert.className = 'marker-shift-alert';
                    alert.textContent = '⏰ خلص شيفتو';
                    div.appendChild(alert);
                }
                // تنبيه لو واقف من ساعتين
                if (child.standingWarning) {
                    div.classList.add('standing-warning');
                    const alert = document.createElement('div');
                    alert.className = 'marker-shift-alert';
                    alert.style.background = '#f59e0b';
                    alert.textContent = '⚠️ واقف من ساعتين';
                    div.appendChild(alert);
                }

                // ===== الاسم والوقت - دائماً ظاهرين =====
                const nameTag = document.createElement('div');
                nameTag.className = 'marker-name-tag';
                const dur = formatDuration(child.placedAt);
                const durText = dur ? ` (${dur})` : '';
                const stateIcon = child.state === 'standing' ? '🧍' : child.state === 'sitting' ? '🪑' : '';
                nameTag.innerHTML = `<span class="marker-name-text">${child.name}</span><span class="marker-name-dur">${stateIcon}${durText}</span>`;
                div.appendChild(nameTag);

            }
        } else {
            // مكان فاضي - علامة واضحة
            const emptyIcon = document.createElement('div');
            emptyIcon.className = 'marker-empty-icon';
            emptyIcon.textContent = '📌';
            div.appendChild(emptyIcon);

            // اسم المكان ظاهر لو فاضي
            if (marker.name) {
                const emptyTag = document.createElement('div');
                emptyTag.className = 'marker-name-tag marker-name-empty';
                emptyTag.innerHTML = `<span class="marker-name-text">${marker.name}</span><span class="marker-name-dur">فاضي</span>`;
                div.appendChild(emptyTag);
            }
        }

        // معلومات المكان (تظهر عند الـ hover كـ tooltip إضافي)
        if (marker.name) {
            const info = document.createElement('div');
            info.className = 'marker-info';
            let text = marker.name;
            if (isTransit) text = '🔄 ' + text;
            if (marker.childId) {
                const child = data.children.find(c => c.id === marker.childId);
                if (child) {
                    const dur = formatDuration(child.placedAt);
                    text += ` - ${child.name}`;
                    if (dur) text += ` (${dur})`;
                    if (child.shiftFinished) text += ' ⏰ خلص شيفتو';
                    if (child.standingWarning) text += ' ⚠️ واقف من ساعتين';
                }
            } else {
                text += ' - فاضي';
            }
            info.textContent = text;
            div.appendChild(info);
        }

        // سحب
        makeDraggable(div, marker);

        // نقر (للتبديل)
        div.addEventListener('click', (e) => {
            if (swapMode) { handleMarkerClickSwap(marker.id); return; }
            if (!div.classList.contains('dragging')) {
                document.getElementById('markerId').value = marker.id;
                document.getElementById('markerModalTitle').textContent = 'تعديل المكان';
                document.getElementById('markerName').value = marker.name || '';
                document.getElementById('markerType').value = marker.type || 'mixed';
                document.getElementById('markerPositionType').value = marker.positionType || 'sitting';
                document.getElementById('markerX').value = marker.x;
                document.getElementById('markerY').value = marker.y;
                document.getElementById('markerCanBeEmpty').checked = marker.canBeEmpty !== false;
                updateMarkerChildSelect(marker.childId);
                openModal('markerModal');
            }
        });

        layer.appendChild(div);
    });
}

function makeDraggable(el, marker) {
    let isDragging = false, startX, startY, hasMoved = false;

    el.addEventListener('mousedown', (e) => {
        hasMoved = false;
        startX = e.clientX; startY = e.clientY;

        const onMove = (me) => {
            const dx = me.clientX - startX, dy = me.clientY - startY;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                hasMoved = true;
                el.classList.add('dragging');
                const rect = document.getElementById('mapContainer').getBoundingClientRect();
                const nx = Math.max(0, Math.min(100, ((me.clientX - rect.left) / rect.width) * 100));
                const ny = Math.max(0, Math.min(100, ((me.clientY - rect.top) / rect.height) * 100));
                el.style.left = nx + '%';
                el.style.top = ny + '%';
                el.dataset.tempX = nx;
                el.dataset.tempY = ny;
            }
        };

        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            el.classList.remove('dragging');
            if (hasMoved) {
                const nx = parseFloat(el.dataset.tempX), ny = parseFloat(el.dataset.tempY);
                if (!isNaN(nx) && !isNaN(ny)) {
                    marker.x = nx; marker.y = ny;
                    Storage.saveData(data);
                }
            }
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
    });
}

// ===== البريك =====
let selectedBreakMinutes = 30;

function openBreakModal(childId) {
    const child = data.children.find(c => c.id === childId);
    if (!child) return;

    document.getElementById('breakChildId').value = childId;
    const marker = child.currentMarkerId ? data.markers.find(m => m.id === child.currentMarkerId) : null;

    if (child.breakUntil && child.breakUntil > Date.now()) {
        const remaining = Math.ceil((child.breakUntil - Date.now()) / 60000);
        const hrs = Math.floor(remaining / 60);
        const mins = remaining % 60;
        const typeText = child.breakType === 'sick' ? '🤕 مرض' : '☕ بريك';
        document.getElementById('breakCurrentInfo').innerHTML =
            `<strong>${child.name}</strong> حالياً في ${typeText}<br>متبقي ${hrs > 0 ? hrs + ' ساعة ' : ''}${mins} دقيقة`;
        document.getElementById('breakModalTitle').textContent = 'حالة البريك';
        document.getElementById('cancelBreakBtn').style.display = 'inline-flex';
    } else {
        document.getElementById('breakCurrentInfo').innerHTML =
            `<strong>${child.name}</strong> - ${marker ? marker.name || 'مكان' : 'بدون مكان'}`;
        document.getElementById('breakModalTitle').textContent = 'إضافة بريك';
        document.getElementById('cancelBreakBtn').style.display = 'none';
    }

    document.querySelectorAll('.break-dur-btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.minutes || b.dataset.min) === selectedBreakMinutes);
    });
    updateBreakDurationLabel();
    renderActiveBreaksList();

    openModal('breakModal');
}

function renderActiveBreaksList() {
    const container = document.getElementById('activeBreaksList');
    if (!container) return;
    const log = data.breakLog || [];
    if (log.length === 0) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'block';
    let html = '<div style="font-weight:700;margin-bottom:6px">📋 سجل البريكات:</div>';
    [...log].reverse().forEach(entry => {
        const typeIcon = entry.type === 'sick' ? '🤕' : '☕';
        const dur = entry.duration < 60 ? `${entry.duration}د` : (entry.duration === 60 ? 'ساعة' : (entry.duration === 120 ? 'ساعتين' : `${entry.duration / 60} ساعات`));
        const time = new Date(entry.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;border-bottom:1px solid rgba(139,92,246,0.15)">
            <span>${typeIcon} <strong>${entry.childName}</strong></span>
            <span style="display:flex;gap:8px;align-items:center">
                <span style="color:#8b5cf6;font-weight:600">${dur}</span>
                <span style="color:var(--text-muted);font-size:9px">${time}</span>
            </span>
        </div>`;
    });
    container.innerHTML = html;
}

document.addEventListener('click', (e) => {
    const btn = e.target.closest('.break-dur-btn');
    if (btn) {
        selectedBreakMinutes = parseInt(btn.dataset.minutes || btn.dataset.min);
        document.querySelectorAll('.break-dur-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateBreakDurationLabel();
    }
});

function updateBreakDurationLabel() {
    const label = document.getElementById('breakDurationLabel');
    if (!label) return;
    let text;
    if (selectedBreakMinutes < 60) text = `${selectedBreakMinutes} دقيقة`;
    else if (selectedBreakMinutes === 60) text = 'ساعة';
    else if (selectedBreakMinutes === 120) text = 'ساعتين';
    else text = `${selectedBreakMinutes / 60} ساعات`;
    label.textContent = `☕ البريك لمدة ${text}`;
}

function confirmBreak() {
    const childId = document.getElementById('breakChildId').value;
    const breakType = document.getElementById('breakType').value;
    const child = data.children.find(c => c.id === childId);
    if (!child) return;

    const originalMarkerId = child.currentMarkerId;
    const originalMarker = originalMarkerId ? data.markers.find(m => m.id === originalMarkerId) : null;

    // لو المكان لا يمكن إفراغه، لازم يكون في حد يملأه
    if (originalMarker && originalMarker.canBeEmpty === false) {
        const filler = findBreakFiller(childId, originalMarker);
        if (!filler) {
            notify(`مكان ${originalMarker.name || 'المكان'} لا يمكن إفراغه ومفيش حد يقدر يملأه - البريك ما اتعملش`, 'warning');
            return;
        }
    }

    // ابدأ البريك
    child.breakType = breakType;
    child.breakUntil = Date.now() + selectedBreakMinutes * 60000;
    child.breakOriginalMarkerId = originalMarkerId || null;

    // شيل الطفل من الخريطة
    if (originalMarker) originalMarker.childId = null;
    child.currentMarkerId = null;
    child.placedAt = null;
    child.state = null;

    // لو المكان لا يمكن إفراغه، حد يملأه
    if (originalMarker && originalMarker.canBeEmpty === false) {
        const filler = findBreakFiller(childId, originalMarker);
        if (filler) {
            const fillerOldMarkerId = filler.currentMarkerId;
            const fillerOldMarker = fillerOldMarkerId ? data.markers.find(m => m.id === fillerOldMarkerId) : null;
            if (fillerOldMarker) fillerOldMarker.childId = null;
            filler.breakOriginalMarkerId = fillerOldMarkerId;
            filler.currentMarkerId = originalMarkerId;
            filler.placedAt = Date.now();
            originalMarker.childId = filler.id;
            applyStandingState(filler, originalMarker);
        }
    }

    // تسجيل في السجل
    if (!data.breakLog) data.breakLog = [];
    const typeText = breakType === 'sick' ? 'مرض' : 'بريك';
    data.breakLog.push({
        childId: child.id,
        childName: child.name,
        type: breakType,
        plannedDuration: selectedBreakMinutes,
        actualDuration: selectedBreakMinutes,
        startTimestamp: Date.now(),
        endTimestamp: null,
        finished: false
    });

    Storage.saveData(data);
    renderAll();
    closeModal('breakModal');
    notify(`تم وضع ${child.name} في ${typeText} لمدة ${selectedBreakMinutes} دقيقة`, 'success');
}

function findBreakFiller(childId, targetMarker) {
    // 1) حد من المرور (على الخريطة)
    let filler = data.children.find(c => {
        if (!c.currentMarkerId || c.id === childId) return false;
        if (c.breakUntil && c.breakUntil > Date.now()) return false;
        if (!canPlace(c, targetMarker)) return false;
        const myMarker = data.markers.find(m => m.id === c.currentMarkerId);
        return myMarker && myMarker.name === 'مرور';
    });
    // 2) حد من مكان canBeEmpty=true (على الخريطة)
    if (!filler) {
        filler = data.children.find(c => {
            if (!c.currentMarkerId || c.id === childId) return false;
            if (c.breakUntil && c.breakUntil > Date.now()) return false;
            if (!canPlace(c, targetMarker)) return false;
            const myMarker = data.markers.find(m => m.id === c.currentMarkerId);
            if (!myMarker) return false;
            if (myMarker.canBeEmpty === false) return false;
            return true;
        });
    }
    return filler || null;
}

function cancelBreak() {
    const childId = document.getElementById('breakChildId').value;
    const child = data.children.find(c => c.id === childId);
    if (!child) return;

    // تحديث السجل بالوقت الفعلي قبل الإلغاء
    const cancelTime = Date.now();
    if (data.breakLog) {
        const logEntry = [...data.breakLog].reverse().find(e => e.childId === child.id && !e.finished);
        if (logEntry) {
            logEntry.endTimestamp = cancelTime;
            logEntry.actualDuration = Math.round((cancelTime - logEntry.startTimestamp) / 60000);
            logEntry.finished = true;
        }
    }

    child.breakUntil = null;
    child.breakType = null;

    const originalMarkerId = child.breakOriginalMarkerId;
    let placed = false;

    if (originalMarkerId) {
        const originalMarker = data.markers.find(m => m.id === originalMarkerId);
        if (originalMarker) {
            if (!originalMarker.childId) {
                // المكان فاضي - رجّعه مباشرة
                child.currentMarkerId = originalMarkerId;
                child.placedAt = Date.now();
                originalMarker.childId = child.id;
                applyStandingState(child, originalMarker);
                placed = true;
            } else {
                // المكان فيه حد (اللي دخل مكانه) - رجّعه مكانه وحط الأول مكانه
                const filler = data.children.find(c => c.id === originalMarker.childId);
                if (filler) {
                    const fillerOriginalId = filler.breakOriginalMarkerId;
                    if (fillerOriginalId) {
                        const fillerOriginal = data.markers.find(m => m.id === fillerOriginalId);
                        if (fillerOriginal && !fillerOriginal.childId) {
                            originalMarker.childId = null;
                            fillerOriginal.childId = filler.id;
                            filler.currentMarkerId = fillerOriginal.id;
                            filler.placedAt = Date.now();
                            filler.breakOriginalMarkerId = null;
                            applyStandingState(filler, fillerOriginal);
                        } else {
                            filler.currentMarkerId = null;
                            filler.placedAt = null;
                            filler.state = null;
                            filler.breakOriginalMarkerId = null;
                        }
                    } else {
                        filler.currentMarkerId = null;
                        filler.placedAt = null;
                        filler.state = null;
                    }

                    originalMarker.childId = child.id;
                    child.currentMarkerId = originalMarkerId;
                    child.placedAt = Date.now();
                    applyStandingState(child, originalMarker);
                    placed = true;
                } else {
                    originalMarker.childId = child.id;
                    child.currentMarkerId = originalMarkerId;
                    child.placedAt = Date.now();
                    applyStandingState(child, originalMarker);
                    placed = true;
                }
            }
        }
    }

    if (!placed) {
        child.currentMarkerId = null;
        child.placedAt = null;
        child.state = null;
    }

    child.breakOriginalMarkerId = null;

    Storage.saveData(data);
    renderAll();
    closeModal('breakModal');
    notify(`تم إلغاء البريك لـ ${child.name}`, 'success');
}
window.cancelBreak = cancelBreak;
window.confirmBreak = confirmBreak;
window.openBreakModal = openBreakModal;

function renderChildrenList() {
    const container = document.getElementById('shiftPersonsList');
    if (!container) return;

    if (data.children.length === 0) {
        container.innerHTML = '<p class="empty-message">لا يوجد أشخاص - اضف شخص جديد</p>';
        return;
    }

    // شريط ملخص
    const total = data.children.length;
    const onMap = data.children.filter(c => c.currentMarkerId).length;
    const waiting = data.children.filter(c => !c.currentMarkerId).length;
    const standing = data.children.filter(c => c.state === 'standing').length;
    const sitting = data.children.filter(c => c.state === 'sitting').length;
    const onBreak = data.children.filter(c => c.breakUntil && c.breakUntil > Date.now()).length;

    let summaryHTML = `<div class="children-summary">
        <span class="summary-item"><strong>${total}</strong> الكل</span>
        <span class="summary-item summary-map"><strong>${onMap}</strong> على الخريطة</span>
        <span class="summary-item summary-waiting"><strong>${waiting}</strong> في الانتظار</span>
        <span class="summary-item summary-standing"><strong>${standing}</strong> واقف</span>
        <span class="summary-item summary-sitting"><strong>${sitting}</strong> جالس</span>
        ${onBreak > 0 ? `<span class="summary-item summary-break"><strong>${onBreak}</strong> بريك</span>` : ''}
    </div>`;

    container.innerHTML = summaryHTML + data.children.map(child => {
        const marker = child.currentMarkerId ? data.markers.find(m => m.id === child.currentMarkerId) : null;
        const dur = formatDuration(child.placedAt);
        const genderText = child.gender === 'girl' ? 'بنت' : 'ولد';

        // حالة أوضح
        let stateHTML = '';
        if (child.breakUntil && child.breakUntil > Date.now()) {
            const remaining = Math.ceil((child.breakUntil - Date.now()) / 60000);
            const hrs = Math.floor(remaining / 60);
            const mins = remaining % 60;
            const typeIcon = child.breakType === 'sick' ? '🤕' : '☕';
            stateHTML = `<span class="state-badge state-break">${typeIcon} بريك (${hrs > 0 ? hrs + 'س ' : ''}${mins}د)</span>`;
        } else if (child.shiftFinished) {
            stateHTML = '<span class="state-badge state-finished">⏰ خلص شيفتو</span>';
        } else if (child.standingWarning) {
            stateHTML = '<span class="state-badge state-standing-long">⚠️ واقف من ساعتين</span>';
        } else if (child.state === 'standing') {
            stateHTML = '<span class="state-badge state-standing">🧍 واقف</span>';
        } else if (child.state === 'sitting') {
            stateHTML = '<span class="state-badge state-sitting">🪑 جالس</span>';
        } else {
            stateHTML = '<span class="state-badge state-none">بدون مكان</span>';
        }

        let photoHTML = child.photoType === 'icon'
            ? `<span class="child-photo-icon">${child.photo}</span>`
            : `<img src="${child.photo}" class="child-photo" alt="${child.name}">`;

        let shiftText = '';
        if (child.shiftId && data.shifts[child.shiftId]) {
            const shift = data.shifts[child.shiftId];
            const icon = child.shiftId === 'morning' ? '☀️' : child.shiftId === 'evening' ? '🌅' : '🌙';
            shiftText = `${icon} ${shift.name}`;
        }

        return `<div class="child-item ${child.shiftFinished ? 'child-shift-done' : ''}" style="position:relative">
            <div onclick="openChildModal(data.children.find(c => c.id === '${child.id}'))" style="display:flex;align-items:center;gap:10px;flex:1;cursor:pointer">
                <div style="position:relative;display:inline-block">
                    ${photoHTML}
                    ${child.badge ? `<span class="child-badge">${child.badge}</span>` : ''}
                </div>
                <div class="child-info">
                    <div class="child-name">${child.name}</div>
                    <div class="child-status">${genderText} ${marker ? ' - ' + (marker.name || 'مكان') : ''}${dur ? ' - منذ ' + dur : ''} ${shiftText ? ' | ' + shiftText : ''}</div>
                    <div class="child-state">${stateHTML}</div>
                </div>
            </div>
            <button class="btn-icon" onclick="event.stopPropagation();openBreakModal('${child.id}')" title="بريك" style="background:var(--bg-tertiary);border:none;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:16px;flex-shrink:0">☕</button>
        </div>`;
    }).join('');
}

function renderWaitingList() {
    const container = document.getElementById('waitingList');
    const countEl = document.getElementById('waitingCount');
    const section = document.getElementById('waitingSection');
    const ready = data.children.filter(c => !c.currentMarkerId);

    if (countEl) countEl.textContent = ready.length;
    if (!container) return;

    // اظهار تلقائي لو في حد في الانتظار
    if (ready.length > 0 && section) {
        container.classList.add('show');
        const arrow = document.getElementById('waitingArrow');
        if (arrow) arrow.textContent = '▼';
    }

    if (ready.length === 0) {
        container.innerHTML = '<p class="empty-message" style="font-size:12px">لا يوجد أشخاص في الانتظار</p>';
        return;
    }

    container.innerHTML = ready.map(child => {
        const photo = child.photoType === 'icon'
            ? `<span style="font-size:20px">${child.photo}</span>`
            : `<img src="${child.photo}" style="width:32px;height:32px;border-radius:50%;object-fit:cover">`;

        return `<div class="waiting-item">
            ${photo}
            <div class="waiting-item-info">
                <div class="waiting-item-name">${child.name}</div>
            </div>
            <div class="waiting-item-actions">
                <button class="waiting-btn" onclick="placeChild('${child.id}')" title=" وضع على مكان فاضي">وضع</button>
            </div>
        </div>`;
    }).join('');
}

function placeChild(childId) {
    const child = data.children.find(c => c.id === childId);
    if (!child) return;

    // الأولوية: أماكن حد خلص شيفتو، بعدين أماكن فاضية
    const finishedMarker = data.markers.find(m => {
        if (!m.childId || m.childId === childId) return false;
        const c = data.children.find(ch => ch.id === m.childId);
        if (!c || !c.shiftFinished) return false;
        if (m.type === 'girls' && child.gender !== 'girl') return false;
        if (m.type === 'boys' && child.gender !== 'boy') return false;
        return true;
    });

    if (finishedMarker) {
        const oldChild = data.children.find(c => c.id === finishedMarker.childId);
        if (oldChild) {
            oldChild.currentMarkerId = null;
            oldChild.placedAt = null;
            oldChild.state = null;
            oldChild.shiftFinished = false;
        }
        finishedMarker.childId = child.id;
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = finishedMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, finishedMarker);
        Storage.saveData(data);
        renderAll();
        notify(`${child.name} بدل ${oldChild?.name || 'الشخص المنتهي'} على ${finishedMarker.name || 'المكان'}`, 'success');
        return;
    }

    const emptyMarker = data.markers.find(m => {
        if (m.childId) return false;
        if (m.type === 'girls' && child.gender !== 'girl') return false;
        if (m.type === 'boys' && child.gender !== 'boy') return false;
        return true;
    });

    if (emptyMarker) {
        child.lastMarkerId = child.currentMarkerId;
        child.currentMarkerId = emptyMarker.id;
        child.placedAt = Date.now();
        applyStandingState(child, emptyMarker);
        emptyMarker.childId = child.id;
        Storage.saveData(data);
        renderAll();
        notify(`${child.name} على ${emptyMarker.name || 'المكان'}`, 'success');
    } else {
        notify('مفيش أماكن فاضية متوافقة', 'warning');
    }
}
window.placeChild = placeChild;

function renderShiftsManagement() {
    const container = document.getElementById('tabShiftsManagement');
    if (!container) return;

    const now = new Date();
    const cairo = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const currentHour = cairo.getHours();

    let html = `<div class="shift-top-actions">
        <button class="btn btn-primary btn-block" onclick="addNewShift()">+ إضافة مناوبة جديدة</button>
        <button class="btn btn-add btn-block" onclick="openChildModalForShift()">+ إنشاء شخص جديد</button>
    </div>
    <div style="margin:8px 0;padding:10px;background:var(--bg-tertiary);border-radius:var(--radius);border:1px solid var(--border-color)">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="font-size:12px;font-weight:700">☕ البريكات:</span>
            <select id="autoBreakDuration" style="padding:4px 8px;border:1px solid var(--border-color);border-radius:var(--radius-xs);font-size:11px">
                <option value="15">15 دقيقة</option>
                <option value="30" selected>30 دقيقة</option>
                <option value="60">ساعة</option>
                <option value="90">ساعة ونص</option>
                <option value="120">ساعتين</option>
            </select>
            <button class="btn btn-swap" onclick="autoAssignBreaks()" style="font-size:11px;padding:5px 10px">☕ توزيع تلقائي للبريكات</button>
            <button class="btn btn-secondary" onclick="clearAllBreaks()" style="font-size:11px;padding:5px 10px">🗑️ مسح البريكات</button>
            <button class="btn btn-secondary" onclick="openBreakDetailsModal()" style="font-size:11px;padding:5px 10px">📋 تفاصيل البريكات</button>
        </div>
        <div style="margin-top:6px;font-size:10px;color:var(--text-muted)">
            البريكات المجدولة: ${data.children.filter(c => c.breakSchedule).length} شخص
        </div>
    </div>`;

    Object.entries(data.shifts || {}).forEach(([shiftId, shift]) => {
        const members = (shift.memberIds || []).map(id => data.children.find(c => c.id === id)).filter(Boolean);
        const active = members.filter(m => m.currentMarkerId);
        const isActive = currentHour >= shift.startTime && currentHour < shift.endTime;
        const isDefault = ['morning', 'evening', 'night'].includes(shiftId);

        const timeDisplay = `${shift.startTime}:00 - ${shift.endTime}:00`;

        html += `<div class="shift-management-card">
            <div class="shift-card-header ${shiftId}">
                <div class="shift-header-info">
                    <span class="shift-icon">${shiftId === 'morning' ? '☀️' : shiftId === 'evening' ? '🌅' : shiftId === 'night' ? '🌙' : '⭐'}</span>
                    <div><strong>${shift.name}</strong><small class="shift-time-badge">${timeDisplay}</small></div>
                </div>
                <div class="shift-header-right">
                    <span class="shift-member-status ${isActive ? 'active' : 'waiting'}">${isActive ? '🟢 شغالة' : '⚪ فاضية'}</span>
                    <span class="shift-member-count">${active.length}/${members.length}</span>
                    ${!isDefault ? `<button onclick="deleteShift('${shiftId}')" style="background:rgba(239,68,68,0.15);border:none;padding:4px 8px;border-radius:4px;cursor:pointer;font-size:12px">🗑️</button>` : ''}
                </div>
            </div>
            <div class="shift-time-editor">
                <label>⏰ وقت البداية:</label>
                <select class="shift-time-select" onchange="updateShiftTime('${shiftId}', 'start', this.value)">
                    ${Array.from({length: 24}, (_, i) => `<option value="${i}" ${shift.startTime === i ? 'selected' : ''}>${i}:00</option>`).join('')}
                </select>
                <label>⏰ وقت النهاية:</label>
                <select class="shift-time-select" onchange="updateShiftTime('${shiftId}', 'end', this.value)">
                    ${Array.from({length: 24}, (_, i) => `<option value="${i}" ${shift.endTime === i ? 'selected' : ''}>${i}:00</option>`).join('')}
                </select>
            </div>
            <div class="shift-members-section">
                <div class="shift-members-list">
                    ${members.length === 0 ? '<div class="shift-empty-members">لا يوجد أعضاء</div>' :
                    members.map(m => {
                        const isOnMap = !!m.currentMarkerId;
                        const isOnBreak = m.breakUntil && m.breakUntil > Date.now();
                        const marker = isOnMap ? data.markers.find(mk => mk.id === m.currentMarkerId) : null;
                        const dur = m.placedAt ? formatDuration(m.placedAt) : '';
                        let breakInfo = '';
                        if (m.breakSchedule) {
                            const bs = m.breakSchedule;
                            const p = bs.startTime >= 12 ? 'م' : 'ص';
                            const h = bs.startTime === 0 ? 12 : (bs.startTime > 12 ? bs.startTime - 12 : bs.startTime);
                            breakInfo = ` | ☕ ${h}:${String(bs.startMinute).padStart(2,'0')} ${p} (${bs.duration}د)`;
                        }
                        const breakRemaining = isOnBreak ? Math.ceil((m.breakUntil - Date.now()) / 60000) : 0;
                        const statusClass = isOnBreak ? 'on-break' : (isOnMap ? 'on-map' : 'waiting-status');
                        const statusText = isOnBreak ? `☕ في البريك (${breakRemaining}د متبقية)` : (isOnMap ? `🟢 على الخريطة ${dur ? '(' + dur + ')' : ''}` : '⚪ في الانتظار');
                        return `<div class="shift-member-item ${isOnBreak ? 'is-break' : (isOnMap ? 'is-active' : '')}">
                            <div class="people-checkbox-icon ${m.gender}" style="width:36px;height:36px">
                                ${m.photoType === 'icon' ? m.photo : (m.gender === 'girl' ? '👧' : '👦')}
                            </div>
                            <div class="shift-member-info">
                                <span class="shift-member-name">${m.name}</span>
                                <span class="shift-member-status-line ${statusClass}">${statusText}${breakInfo}</span>
                            </div>
                            <button class="shift-member-ready-btn" onclick="markShiftMemberReady('${shiftId}', '${m.id}')">✓ جاهز</button>
                            <button class="shift-member-remove" onclick="removeMemberFromShift('${shiftId}', '${m.id}')">✕</button>
                        </div>`;
                    }).join('')}
                </div>
            </div>
            <button class="btn btn-add-member btn-block" onclick="addMemberToShift('${shiftId}')">+ إضافة عضو</button>
        </div>`;
    });

    container.innerHTML = html;
}

// ===== توزيع البريكات تلقائياً =====
function autoAssignBreaks() {
    let breakDur = parseInt(document.getElementById('autoBreakDuration')?.value) || 30;

    let assigned = 0;
    Object.entries(data.shifts).forEach(([shiftId, shift]) => {
        const members = (shift.memberIds || []).map(id => data.children.find(c => c.id === id)).filter(Boolean);
        if (members.length === 0) return;

        const shiftStart = shift.startTime;
        const shiftEnd = shift.endTime;
        // حساب مدة الشيفت بالساعات (ممكن يعدي يوم)
        let shiftDurationHrs = shiftEnd - shiftStart;
        if (shiftDurationHrs <= 0) shiftDurationHrs += 24;
        const shiftDurMin = shiftDurationHrs * 60;

        // وقت التوزيع المتاح (من بعد نص ساعة من البداية لغاية نص ساعة قبل النهاية)
        const safeStartMin = Math.floor(breakDur / 2);
        const safeEndMin = shiftDurMin - Math.floor(breakDur / 2);
        const availableMin = safeEndMin - safeStartMin;
        if (availableMin <= 0) return;

        members.forEach((child, i) => {
            //وزع البريكات بالتساوي على الوقت المتاح
            const breakOffsetMin = Math.floor(safeStartMin + i * availableMin / members.length);
            const breakStartHour = (shiftStart + Math.floor(breakOffsetMin / 60)) % 24;
            const breakStartMin = breakOffsetMin % 60;
            child.breakSchedule = {
                shiftId: shiftId,
                startTime: breakStartHour,
                startMinute: breakStartMin,
                duration: breakDur
            };
            assigned++;
        });
    });

    Storage.saveData(data);
    renderAll();
    notify(`تم توزيع ${assigned} بريك بالتساوي على المناوبات ☕`, 'success');
}
window.autoAssignBreaks = autoAssignBreaks;

function clearAllBreaks() {
    if (!confirm('مسح جميع البريكات المجدولة؟')) return;
    data.children.forEach(c => { c.breakSchedule = null; });
    Storage.saveData(data);
    renderAll();
    notify('تم مسح جميع البريكات', 'success');
}
window.clearAllBreaks = clearAllBreaks;

function openBreakDetailsModal() {
    const container = document.getElementById('breakDetailsContent');
    const log = data.breakLog || [];

    // حساب الوقت الفعلي لكل شخص
    const childBreaks = {};
    log.forEach(entry => {
        if (!childBreaks[entry.childId]) {
            childBreaks[entry.childId] = { name: entry.childName, type: entry.type, totalMinutes: 0, sessions: 0 };
        }
        childBreaks[entry.childId].totalMinutes += entry.actualDuration || 0;
        childBreaks[entry.childId].sessions++;
        if (entry.type === 'sick') childBreaks[entry.childId].type = 'sick';
    });

    let html = '';

    // عرض كل الأشخاص
    data.children.forEach(child => {
        const info = childBreaks[child.id];
        const totalMin = info ? info.totalMinutes : 0;
        const sessions = info ? info.sessions : 0;
        const photo = child.photoType === 'icon' ? child.photo : (child.gender === 'girl' ? '👧' : '👦');
        const isOnBreak = child.breakUntil && child.breakUntil > Date.now();
        const durText = totalMin > 0 ? (totalMin < 60 ? `${totalMin} دقيقة` : (totalMin === 60 ? 'ساعة' : (totalMin === 120 ? 'ساعتين' : `${Math.floor(totalMin / 60)}س ${totalMin % 60 > 0 ? totalMin % 60 + 'د' : ''}`))) : 'لم يأخذ بريك';
        const sessionsText = sessions > 0 ? `(${sessions} ${sessions === 1 ? 'مرة' : 'مرات'})` : '';

        let borderColor = 'var(--border-color)';
        let bgColor = 'var(--bg-tertiary)';
        if (isOnBreak) {
            borderColor = '#f59e0b';
            bgColor = 'rgba(245,158,11,0.08)';
        } else if (totalMin > 0) {
            borderColor = '#8b5cf6';
            bgColor = 'rgba(139,92,246,0.08)';
        }

        html += `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;margin-bottom:4px;background:${bgColor};border-radius:var(--radius-sm);border-right:3px solid ${borderColor}">
            <span style="font-size:20px">${photo}</span>
            <div style="flex:1;min-width:0">
                <div style="font-weight:700;font-size:12px">${child.name}</div>
                ${isOnBreak ? '<div style="font-size:9px;color:#f59e0b">☕ في البريك حالياً</div>' : ''}
            </div>
            <div style="text-align:left">
                <div style="background:${totalMin > 0 ? 'rgba(139,92,246,0.15)' : 'var(--bg-secondary)'};color:${totalMin > 0 ? '#8b5cf6' : 'var(--text-muted)'};padding:3px 8px;border-radius:var(--radius-xs);font-size:10px;font-weight:700">${durText} ${sessionsText}</div>
            </div>
        </div>`;
    });

    // سجل تفصيلي
    if (log.length > 0) {
        html += '<div style="margin-top:15px;padding-top:10px;border-top:1px solid var(--border-color)">';
        html += '<div style="font-weight:700;font-size:12px;margin-bottom:8px">📋 السجل التفصيلي:</div>';
        [...log].reverse().forEach(entry => {
            const typeIcon = entry.type === 'sick' ? '🤕' : '☕';
            const dur = entry.actualDuration < 60 ? `${entry.actualDuration}د` : (entry.actualDuration === 60 ? 'ساعة' : `${entry.actualDuration / 60} ساعات`);
            const time = new Date(entry.startTimestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
            html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;font-size:10px;border-bottom:1px solid rgba(139,92,246,0.1)">
                <span>${typeIcon} ${entry.childName}</span>
                <span style="color:var(--text-muted)">${time}</span>
                <span style="color:#8b5cf6;font-weight:600">${dur}</span>
            </div>`;
        });
        html += '</div>';
    }

    container.innerHTML = html || '<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:12px">لا يوجد بيانات</div>';
    openModal('breakDetailsModal');
}
window.openBreakDetailsModal = openBreakDetailsModal;

// ===== بدء التطبيق =====
document.addEventListener('DOMContentLoaded', init);

// حفظ قبل الإغلاق
window.addEventListener('beforeunload', () => Storage.saveData(data));
