/**
 * التطبيق الرئيسي
 * يربط جميع المكونات معاً
 */

// المتغيرات العامة
let currentClickPosition = null;
let swapMode = false;
let firstSelectedMarker = null;
let secondSelectedMarker = null;

/**
 * تهيئة التطبيق
 */
function initApp() {
    // تحميل البيانات
    storage.loadData();
    storage.loadTemplates();
    storage.loadPeopleTemplates();

    // تهيئة جدولة الاستراحات
    breakScheduler = new BreakScheduler(storage);

    // تطبيق الإعدادات
    const settings = storage.getSettings();
    document.getElementById('scheduleStart').value = settings.scheduleStart || 0;
    document.getElementById('scheduleDuration').value = settings.scheduleDuration || 120;

    // تحميل مسؤولي المناوبات
    loadShiftManagers();

    // تحميل الملاحظات
    loadNotes();

    // تحميل القوالب
    loadTemplatesList();
    loadPeopleTemplatesList();

    // عرض البيانات
    renderAll();

    // إضافة مستمعي الأحداث
    setupEventListeners();

    // تحديث عرض المدة كل دقيقة
    setInterval(() => {
        renderAll();
    }, 60000);

}

/**
 * إعداد مستمعي الأحداث
 */
function setupEventListeners() {
    // النقر على الخريطة لإضافة مكان
    const mapContainer = document.getElementById('mapContainer');
    mapContainer.addEventListener('click', handleMapClick);

    // نموذج المكان
    document.getElementById('markerForm').addEventListener('submit', handleMarkerSubmit);

    // زر حذف المكان
    document.getElementById('deleteMarkerBtn').addEventListener('click', handleMarkerDelete);

    // نموذج الطفل
    document.getElementById('childForm').addEventListener('submit', handleChildSubmit);

    // زر إضافة شخص
    document.getElementById('addChildBtn').addEventListener('click', () => {
        ui.openChildModal();
    });

    // تطبيق الإعدادات
    document.getElementById('applySettings').addEventListener('click', handleApplySettings);

    // تبديل الكل
    document.getElementById('swapAll').addEventListener('click', () => {
        toggleAll();
    });

    // مسح جميع البيانات
    document.getElementById('clearAll').addEventListener('click', handleClearAll);
    document.getElementById('clearAllSettings').addEventListener('click', handleClearAll);

    // عرض جدول المناوبات
    document.getElementById('showScheduleBtn').addEventListener('click', () => {
        // إعادة تحميل البيانات للتأكد من الترقية
        storage.loadData();
        displayScheduleTable();
        document.getElementById('scheduleModal').classList.add('active');
    });

    // اختيار نوع الصورة
    document.querySelectorAll('input[name="photoOption"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            ui.selectedPhotoType = e.target.value;
            if (e.target.value === 'icon') {
                document.getElementById('iconsGrid').style.display = 'grid';
                document.getElementById('childPhoto').style.display = 'none';
            } else {
                document.getElementById('iconsGrid').style.display = 'none';
                document.getElementById('childPhoto').style.display = 'block';
            }
        });
    });

    // رفع صورة
    document.getElementById('childPhoto').addEventListener('change', handlePhotoUpload);

    // تغيير نوع الطفل
    document.getElementById('childGender').addEventListener('change', (e) => {
        const gender = e.target.value;
        ui.loadIcons(gender);
        ui.updateChildMarkerSelect(null, gender);
    });

    // تأكيد الحذف
    document.getElementById('confirmDelete').addEventListener('click', () => {
        ui.executeConfirm();
    });

    // زر تبديل مكانين
    document.getElementById('swapTwoPlacesBtn').addEventListener('click', handleSwapTwoPlaces);

    // زر إلغاء التبديل
    document.getElementById('cancelSwapBtn').addEventListener('click', cancelSwapMode);

    // زر حفظ مسؤولي المناوبات
    document.getElementById('saveShiftManagers').addEventListener('click', handleSaveShiftManagers);

    // زر حفظ الملاحظات
    document.getElementById('saveNotes').addEventListener('click', handleSaveNotes);

    // قائمة القوالب
    document.getElementById('templatesBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = document.getElementById('templatesMenu');
        menu.classList.toggle('active');
    });

    // إغلاق قائمة القوالب عند النقر خارجها
    document.addEventListener('click', (e) => {
        const menu = document.getElementById('templatesMenu');
        if (!e.target.closest('.templates-dropdown')) {
            menu.classList.remove('active');
        }
        const waitingDropdown = document.getElementById('waitingAddDropdown');
        if (waitingDropdown && !e.target.closest('.waiting-add-section')) {
            waitingDropdown.classList.remove('active');
        }
    });

    // زر حفظ كقالب جديد (أماكن)
    document.getElementById('saveAsTemplateBtn').addEventListener('click', openSaveTemplateModal);

    // نموذج حفظ القالب (أماكن)
    document.getElementById('templateForm').addEventListener('submit', handleSaveTemplate);

    // قائمة قوالب الأشخاص
    document.getElementById('peopleTemplatesBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = document.getElementById('peopleTemplatesMenu');
        menu.classList.toggle('active');
        // إغلاق القائمة الأخرى
        document.getElementById('templatesMenu').classList.remove('active');
    });

    // زر حفظ كقالب جديد (أشخاص)
    document.getElementById('saveAsPeopleTemplateBtn').addEventListener('click', openSavePeopleTemplateModal);

    // تحديد/إلغاء تحديد الكل في قالب الأشخاص
    document.getElementById('selectAllPeople').addEventListener('change', (e) => {
        document.querySelectorAll('input[name="peopleCheckbox"]').forEach(cb => {
            cb.checked = e.target.checked;
        });
    });

    // نموذج حفظ القالب (أشخاص)
    document.getElementById('peopleTemplateForm').addEventListener('submit', handleSavePeopleTemplate);

    // إغلاق النوافذ عند النقر خارجها
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // ===== جديد: ربط أحداث المناوبات =====
    // أزرار إضافة عضو للمناوبات - event delegation
    document.getElementById('tabShiftsManagement').addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-add-member');
        if (btn) {
            const shiftId = btn.dataset.shift;
            ui.openAddMemberModal(shiftId);
        }
    });

    // زر إضافة مناوبة جديدة
    document.getElementById('addNewShiftBtn').addEventListener('click', () => {
        document.getElementById('addShiftModal').classList.add('active');
    });

    // نموذج إضافة مناوبة جديدة
    document.getElementById('addShiftForm').addEventListener('submit', handleAddShift);
}

/**
 * معالجة النقر على الخريطة
 */
function handleMapClick(e) {
    // التأكد من أن النقر لم يكن على نقطة موجودة أو أي عنصر بداخلها
    const clickedMarker = e.target.closest('.marker');
    if (clickedMarker) {
        // النقر كان على نقطة موجودة، لا تفعل شيء (سيتم التعامل معه في makeDraggable)
        return;
    }

    const mapContainer = document.getElementById('mapContainer');
    const rect = mapContainer.getBoundingClientRect();

    // حساب الإحداثيات بالنسبة المئوية
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    currentClickPosition = { x, y };

    // فتح نافذة إضافة مكان
    ui.openMarkerModal();

    // حفظ الإحداثيات في النموذج
    document.getElementById('markerX').value = x;
    document.getElementById('markerY').value = y;
}

/**
 * معالجة إرسال نموذج المكان
 */
function handleMarkerSubmit(e) {
    e.preventDefault();

    const markerId = document.getElementById('markerId').value;
    const name = document.getElementById('markerName').value.trim();
    const x = parseFloat(document.getElementById('markerX').value);
    const y = parseFloat(document.getElementById('markerY').value);
    const type = document.getElementById('markerType').value;
    const positionType = document.getElementById('markerPositionType').value;
    const childId = document.getElementById('markerChild').value || null;
    const allowBreak = document.getElementById('markerAllowBreak').checked;

    if (isNaN(x) || isNaN(y)) {
        ui.showNotification('الإحداثيات غير صالحة', 'error');
        return;
    }

    if (markerId) {
        // تحديث مكان موجود
        const marker = storage.getMarker(markerId);

        // إذا كان هناك طفل قديم في هذا المكان، نزيله
        if (marker && marker.childId && marker.childId !== childId) {
            storage.updateChild(marker.childId, { currentMarkerId: null });
        }

        // تحديث المكان بالطفل الجديد
        storage.updateMarker(markerId, { name, type, positionType, childId, allowBreak });

        // تحديث الطفل المرتبط
        if (childId) {
            // إزالة الطفل من أي مكان آخر كان فيه
            storage.data.markers.forEach(m => {
                if (m.childId === childId && m.id !== markerId) {
                    m.childId = null;
                    storage.updateMarker(m.id, { childId: null });
                }
            });

            // تحديث الطفل ليشير إلى هذا المكان مع تحديث وقت التعيين والحالة
            const marker = storage.getMarker(markerId);
            const newState = marker && marker.positionType === 'standing' ? 'standing' : 'sitting';
            storage.updateChild(childId, { currentMarkerId: markerId, placedAt: Date.now(), state: newState, shiftStatus: 'active' });
        } else if (marker && marker.childId) {
            // إذا تم إزالة الطفل من المكان، حدّث الطفل
            storage.updateChild(marker.childId, { currentMarkerId: null, placedAt: null, shiftStatus: 'waiting' });
        }

        ui.showNotification('تم تحديث المكان بنجاح', 'success');
    } else {
        // إضافة مكان جديد
        const newMarker = {
            id: generateId(),
            name,
            x,
            y,
            type,
            positionType,
            childId,
            allowBreak
        };

        storage.addMarker(newMarker);

        // تحديث الطفل المرتبط
        if (childId) {
            // إزالة الطفل من أي مكان آخر
            storage.data.markers.forEach(m => {
                if (m.childId === childId) {
                    storage.updateMarker(m.id, { childId: null });
                }
            });

            // تحديث الطفل ليشير إلى المكان الجديد مع تحديث وقت التعيين والحالة
            const newState = newMarker.positionType === 'standing' ? 'standing' : 'sitting';
            storage.updateChild(childId, { currentMarkerId: newMarker.id, placedAt: Date.now(), state: newState, shiftStatus: 'active' });
        }

        ui.showNotification('تم إضافة المكان بنجاح', 'success');
    }

    closeModal('markerModal');
    renderAll();
}

/**
 * معالجة حذف المكان
 */
function handleMarkerDelete() {
    const markerId = document.getElementById('markerId').value;

    if (!markerId) {
        closeModal('markerModal');
        return;
    }

    ui.openConfirmModal('هل أنت متأكد من حذف هذا المكان؟', () => {
        storage.deleteMarker(markerId);
        ui.showNotification('تم حذف المكان', 'success');
        closeModal('markerModal');
        renderAll();
    });
}

/**
 * معالجة إرسال نموذج الطفل
 */
function handleChildSubmit(e) {
    e.preventDefault();

    const childId = document.getElementById('childId').value;
    const name = document.getElementById('childName').value.trim();
    const gender = document.getElementById('childGender').value;
    const markerId = document.getElementById('childMarker').value || null;
    const badge = document.querySelector('input[name="badgeOption"]:checked')?.value || '';

    // بيانات الشيفت (نظام 12 ساعة)
    const shiftStart = document.getElementById('shiftStartHour').value;
    const shiftStartPeriod = document.getElementById('shiftStartPeriod').value;
    const shiftEnd = document.getElementById('shiftEndHour').value;
    const shiftEndPeriod = document.getElementById('shiftEndPeriod').value;
    const shiftStatus = document.querySelector('input[name="shiftStatus"]:checked')?.value || 'waiting';

    if (!name) {
        ui.showNotification('يرجى إدخال الاسم', 'error');
        return;
    }

    // الحصول على الصورة
    let photo, photoType;

    if (ui.selectedPhotoType === 'icon') {
        photo = ui.selectedIcon;
        photoType = 'icon';
    } else {
        const preview = document.getElementById('photoPreview');
        const img = preview.querySelector('img');

        if (!img) {
            ui.showNotification('يرجى اختيار صورة', 'error');
            return;
        }

        photo = img.src;
        photoType = 'upload';
    }

    // التحقق من نوع المكان
    if (markerId) {
        const marker = storage.getMarker(markerId);
        if (marker && marker.type !== 'mixed') {
            if (marker.type === 'girls' && gender !== 'girl') {
                ui.showNotification('هذا المكان للبنات فقط', 'error');
                return;
            }
            if (marker.type === 'boys' && gender !== 'boy') {
                ui.showNotification('هذا المكان للأولاد فقط', 'error');
                return;
            }
        }
    }

    // بيانات الشيفت المشتركة (نحول 12 ساعة → 24 ساعة للتخزين)
    const shiftData = {
        shiftStart: shiftStart ? to24Hour(parseInt(shiftStart), shiftStartPeriod) : null,
        shiftEnd: shiftEnd ? to24Hour(parseInt(shiftEnd), shiftEndPeriod) : null,
        shiftStatus: shiftStatus
    };

    if (childId) {
        // تحديث طفل موجود
        const marker = markerId ? storage.getMarker(markerId) : null;
        const newState = marker && marker.positionType === 'standing' ? 'standing' : 'sitting';

        const updates = {
            name,
            gender,
            photo,
            photoType,
            badge,
            currentMarkerId: markerId,
            placedAt: markerId ? Date.now() : null,
            state: markerId ? newState : 'sitting',
            shiftStatus: markerId ? 'active' : undefined,
            ...shiftData
        };

        storage.updateChild(childId, updates);

        // تحديث المكان المرتبط
        if (markerId) {
            if (marker) {
                storage.updateMarker(markerId, { childId });
            }
        }

        ui.showNotification('تم تحديث البيانات بنجاح', 'success');
    } else {
        // إضافة طفل جديد
        const marker = markerId ? storage.getMarker(markerId) : null;
        const newState = marker && marker.positionType === 'standing' ? 'standing' : 'sitting';

        const newChild = {
            id: generateId(),
            name,
            gender,
            photo,
            photoType,
            badge,
            currentMarkerId: markerId,
            state: markerId ? newState : 'sitting',
            lastStateChange: Date.now(),
            placedAt: markerId ? Date.now() : null,
            ...shiftData
        };

        storage.addChild(newChild);

        // تحديث المكان المرتبط
        if (markerId) {
            const marker = storage.getMarker(markerId);
            if (marker) {
                storage.updateMarker(markerId, { childId: newChild.id });
            }
        }

        ui.showNotification('تمت الإضافة بنجاح', 'success');
    }

    closeModal('childModal');
    renderAll();
    ui.renderShiftsManagement();
}

/**
 * معالجة رفع الصورة
 */
function handlePhotoUpload(e) {
    const file = e.target.files[0];

    if (!file) return;

    // التحقق من حجم الملف (حد أقصى 2MB)
    if (file.size > 2 * 1024 * 1024) {
        ui.showNotification('حجم الصورة كبير جداً (الحد الأقصى 2MB)', 'error');
        e.target.value = '';
        return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
        ui.showPhotoPreview(event.target.result);
        ui.selectedPhotoType = 'upload';
    };

    reader.onerror = () => {
        ui.showNotification('فشل تحميل الصورة', 'error');
    };

    reader.readAsDataURL(file);
}

/**
 * تعيين مدة سريعة
 */
function setDuration(minutes, evt) {
    document.getElementById('scheduleDuration').value = minutes;
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    if (evt && evt.target) evt.target.classList.add('active');
}

/**
 * معالجة تطبيق الإعدادات
 */
function handleApplySettings() {
    const scheduleStart = parseInt(document.getElementById('scheduleStart').value);
    const scheduleDuration = parseInt(document.getElementById('scheduleDuration').value);


    if (isNaN(scheduleStart) || scheduleStart < 0 || scheduleStart > 23) {
        ui.showNotification('بداية المناوبة غير صالحة (0-23)', 'error');
        return;
    }

    if (isNaN(scheduleDuration) || scheduleDuration < 1 || scheduleDuration > 180) {
        ui.showNotification('مدة المناوبة غير صالحة (1-180 دقيقة)', 'error');
        return;
    }

    // تحديث الإعدادات
    storage.updateSettings({
        scheduleStart: scheduleStart,
        scheduleDuration: scheduleDuration
    });


    ui.showNotification('تم تطبيق الإعدادات بنجاح', 'success');
}

/**
 * تبديل جميع الأولاد/البنات من نوع معين بشكل تدويري
 * كل شخص ينتقل للمكان التالي (الأول ← الثاني، الثاني ← الثالث، ... الأخير ← الأول)
 */
function toggleAllChildrenByGender(gender) {
    const children = storage.getChildrenByGender(gender);

    // تصفية الأطفال الذين لديهم أماكن حالية
    const childrenWithMarkers = children.filter(child => child.currentMarkerId);

    if (childrenWithMarkers.length < 2) {
        ui.showNotification(
            gender === 'girl' ? 'يجب أن يكون هناك بنتان على الأقل في أماكن للتبديل' : 'يجب أن يكون هناك ولدان على الأقل في أماكن للتبديل',
            'warning'
        );
        return;
    }

    // الحصول على قائمة المكانات الحالية
    const markerIds = childrenWithMarkers.map(child => child.currentMarkerId);

    // إضافة تأثير دوران على جميع العلامات قبل التبديل
    markerIds.forEach(markerId => {
        const markerElement = document.querySelector(`[data-marker-id="${markerId}"]`);
        if (markerElement) {
            markerElement.classList.add('rotating');
            setTimeout(() => markerElement.classList.remove('rotating'), 500);
        }
    });

    // تدوير المكانات (إزاحة بمقدار 1)
    // [A, B, C, D] → [D, A, B, C]
    const rotatedMarkerIds = [markerIds[markerIds.length - 1], ...markerIds.slice(0, -1)];

    // الانتظار قليلاً قبل التحديث لإظهار التأثير
    setTimeout(() => {
        // تحديث كل طفل بمكانه الجديد
        childrenWithMarkers.forEach((child, index) => {
            const newMarkerId = rotatedMarkerIds[index];

            // تحديث الطفل بالمكان الجديد مع تحديث وقت التعيين
            storage.updateChild(child.id, {
                currentMarkerId: newMarkerId,
                placedAt: Date.now()
            });

            // تحديث المكان الجديد ليشير للطفل
            storage.updateMarker(newMarkerId, {
                childId: child.id
            });
        });

        renderAll();

        const genderText = gender === 'girl' ? 'البنات' : 'الأولاد';
        const markerCount = markerIds.length;
        ui.showNotification(`تم تبديل ${genderText} بين ${markerCount} مكان بشكل تدويري`, 'success');
    }, 300);
}

/**
 * تحويل 12 ساعة → 24 ساعة
 */
function to24Hour(hour12, period) {
    if (period === 'AM') {
        return hour12 === 12 ? 0 : hour12;
    } else {
        return hour12 === 12 ? 12 : hour12 + 12;
    }
}

/**
 * تحويل 24 ساعة → 12 ساعة (ترجع {hour, period, label})
 */
function to12Hour(hour24) {
    const period = hour24 >= 12 ? 'PM' : 'AM';
    let hour12 = hour24 % 12;
    if (hour12 === 0) hour12 = 12;
    const arPeriod = period === 'AM' ? 'ص' : 'م';
    return { hour: hour12, period, arPeriod, label: `${hour12}${arPeriod}` };
}

/**
 * فحص الشيفتات المنتهية + إشعار + استبدال تلقائي
 */
let lastShiftCheckTime = 0;
let activeFinishedChild = null;

function checkFinishedShifts() {
    const now = Date.now();

    if (now - lastShiftCheckTime < 30000) return;
    lastShiftCheckTime = now;

    const finished = storage.getFinishedShiftChildren();
    if (finished.length === 0) return;

    finished.forEach(child => {
        showShiftEndNotification(child);
    });
}

function showShiftEndNotification(finishedChild) {
    if (document.querySelector('.shift-end-notification.show')) return;

    activeFinishedChild = finishedChild;

    const readyChildren = storage.getReadyChildren();
    const hasReplacement = readyChildren.length > 0;

    let replaceHTML = '';
    if (hasReplacement) {
        replaceHTML = `
            <div style="margin-top: 10px; font-size: 13px;">
                🎯 جاهز للاستبدال: <strong>${readyChildren.map(c => c.name).join('، ')}</strong>
            </div>
            <button class="shift-replace-btn" onclick="autoReplaceWithReady()">
                ✅ استبدال تلقائي
            </button>
        `;
    }

    const notif = document.createElement('div');
    notif.className = 'shift-end-notification';
    notif.id = 'shiftEndNotif';
    notif.innerHTML = `
        <h4>⏰ انتهى الشيفت!</h4>
        <p><strong>${finishedChild.name}</strong> خلص شيفتو (${to12Hour(finishedChild.shiftStart).label} - ${to12Hour(finishedChild.shiftEnd).label})</p>
        ${replaceHTML}
        <button class="shift-replace-btn" style="background: rgba(255,255,255,0.2); margin-top: 8px;" onclick="dismissShiftNotification()">
            إغلاق
        </button>
    `;

    document.body.appendChild(notif);
    setTimeout(() => notif.classList.add('show'), 50);

    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.value = 800;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.3);
        setTimeout(() => {
            const o2 = audioCtx.createOscillator();
            const g2 = audioCtx.createGain();
            o2.connect(g2);
            g2.connect(audioCtx.destination);
            o2.frequency.value = 600;
            o2.type = 'sine';
            g2.gain.setValueAtTime(0.3, audioCtx.currentTime);
            o2.start(audioCtx.currentTime);
            o2.stop(audioCtx.currentTime + 0.3);
        }, 400);
    } catch(e) {}
}

function dismissShiftNotification() {
    const notif = document.getElementById('shiftEndNotif');
    if (notif) {
        notif.classList.remove('show');
        setTimeout(() => notif.remove(), 500);
    }
    activeFinishedChild = null;
}

function autoReplaceWithReady() {
    if (!activeFinishedChild) return;
    const readyChildren = storage.getReadyChildren();
    if (readyChildren.length === 0) {
        ui.showNotification('ما فيش أحد جاهز!', 'warning');
        return;
    }
    const success = storage.replaceChild(activeFinishedChild.id, readyChildren[0].id);
    if (success) {
        dismissShiftNotification();
        renderAll();
        ui.showNotification(`✅ ${readyChildren[0].name} بدل ${activeFinishedChild.name}!`, 'success');
    }
}

window.autoReplaceWithReady = autoReplaceWithReady;
window.dismissShiftNotification = dismissShiftNotification;

ui.onWaitingActivate = function(childId) {
    const finished = storage.getFinishedShiftChildren();
    if (finished.length > 0 && finished[0].currentMarkerId) {
        const success = storage.replaceChild(finished[0].id, childId);
        if (success) {
            renderAll();
            ui.showNotification(`✅ تم التفعيل بنجاح!`, 'success');
        }
    } else {
        ui.showNotification('مفيش حد خلص شيفتو', 'info');
    }
};

/**
 * تبديل جميع الأطفال معاً (بنات وأولاد)
 * قواعد حديدية:
 * 👧 بنت → أماكن "بنات" أو "مختلط" ONLY (مش أولاد أبداً)
 * 👦 ولد → أماكن "أولاد" أو "مختلط" ONLY (مش بنات أبداً)
 * مهم: المختلط بينفش بين الجماعات!
 */
/**
 * تبديل ذكي مبني على الوقت
 * وقف: ساعتين كحد أقصى
 * قعد: ساعة كحد أقصى
 */
// ===== التبديل السريع (زر "تبديل الكل") =====
function toggleAll() {
    const allChildren = storage.getChildren();
    const allMarkers = storage.getMarkers();
    if (allMarkers.length === 0) return;

    const now = Date.now();
    const moves = [];
    const movedChildIds = new Set();
    const movedMarkerIds = new Set();

    function canGo(child, marker) {
        if (marker.type === 'mixed') return true;
        if (child.gender === 'girl' && marker.type === 'girls') return true;
        if (child.gender === 'boy' && marker.type === 'boys') return true;
        return false;
    }

    // جمع كل الأشخاص المأهولين مرتبين بالوقت (الأقدم أولاً)
    const occupied = [];
    allMarkers.forEach(m => {
        if (!m.childId) return;
        const c = allChildren.find(x => x.id === m.childId);
        if (c) occupied.push({ child: c, marker: m, placedAt: c.placedAt || 0 });
    });
    occupied.sort((a, b) => a.placedAt - b.placedAt);

    // تجميع الأماكن حسب الجنس المتوافق
    function getCompatibleMarkers(child) {
        return allMarkers.filter(m => canGo(child, m));
    }

    // لكل شخص، نبحث عن مكان أقرب (الأقدم في الاستخدام) يناسبه
    // ونعمل دوران: كل شخص يروح للمكان اللي قبله
    const rotationPairs = [];

    occupied.forEach(item => {
        if (movedChildIds.has(item.child.id)) return;
        if (movedMarkerIds.has(item.marker.id)) return;

        const compatibleMarkers = getCompatibleMarkers(item.child);
        if (compatibleMarkers.length <= 1) return;

        // ترتيب الأماكن المتوافقة حسب وقت الاستخدام (الأقدم أولاً)
        const markersByAge = compatibleMarkers
            .filter(m => !movedMarkerIds.has(m.id))
            .map(m => {
                const occupant = occupied.find(o => o.marker.id === m.id);
                return { marker: m, occupant, age: occupant ? occupant.placedAt : Infinity };
            })
            .sort((a, b) => a.age - b.age);

        if (markersByAge.length < 2) return;

        // نبحث عن شخص في مكان أقدم يقدر يبدل معاه
        for (const target of markersByAge) {
            if (target.marker.id === item.marker.id) continue;
            if (movedChildIds.has(target.occupant?.child?.id)) continue;
            if (!target.occupant) continue;
            if (!canGo(target.occupant.child, item.marker)) continue;

            // وجدنا زوجين يبدلان
            rotationPairs.push({
                childA: item.child,
                markerA: item.marker,
                childB: target.occupant.child,
                markerB: target.marker
            });
            movedChildIds.add(item.child.id);
            movedChildIds.add(target.occupant.child.id);
            movedMarkerIds.add(item.marker.id);
            movedMarkerIds.add(target.marker.id);
            break;
        }
    });

    // تحويل الأزواج إلى حركات
    rotationPairs.forEach(pair => {
        const stateA = pair.markerB.positionType === 'standing' ? 'standing' : 'sitting';
        const stateB = pair.markerA.positionType === 'standing' ? 'standing' : 'sitting';
        moves.push({ childId: pair.childA.id, to: pair.markerB.id, state: stateA });
        moves.push({ childId: pair.childB.id, to: pair.markerA.id, state: stateB });
    });

    if (moves.length === 0) {
        ui.showNotification('مفيش تبديل دلوقتي', 'info');
        return;
    }

    executeMoves(moves, now);
    ui.showNotification(`تم التبديل - ${moves.length / 2} حركة ✨`, 'success');
}

// ===== الفحص التلقائي (كل 15 دقيقة) =====
function autoTimeCheck() {
    const allChildren = storage.getChildren();
    const allMarkers = storage.getMarkers();
    if (allMarkers.length === 0) return;

    const now = Date.now();
    const MAX = 2 * 60 * 60 * 1000; // ساعتين بالميلي ثانية
    const moves = [];
    const movedChildIds = new Set();
    const movedMarkerIds = new Set();

    function canGo(child, marker) {
        if (marker.type === 'mixed') return true;
        if (child.gender === 'girl' && marker.type === 'girls') return true;
        if (child.gender === 'boy' && marker.type === 'boys') return true;
        return false;
    }

    // جمع كل الأشخاص في أماكنهم
    const occupied = [];
    allMarkers.forEach(m => {
        if (!m.childId) return;
        const c = allChildren.find(x => x.id === m.childId);
        if (c && c.placedAt) occupied.push({ child: c, marker: m });
    });

    // فرز حسب المدة (الأطول أولاً)
    occupied.sort((a, b) => (a.child.placedAt || 0) - (b.child.placedAt || 0));

    // الأشخاص المتأخرون (واقفين أكتر من ساعتين)
    const overdue = [];
    const others = [];

    occupied.forEach(item => {
        const elapsed = now - item.child.placedAt;
        if (item.marker.positionType === 'standing' && elapsed >= MAX) {
            overdue.push(item);
        } else {
            others.push(item);
        }
    });

    // لكل شخص متأخر، نبحث عن مكان يبدله فيه
    overdue.forEach(overdueItem => {
        if (movedChildIds.has(overdueItem.child.id)) return;

        // أولاً: نبحث عن شخص قاعد في مكان متوافق
        let swapPartner = others.find(o => {
            if (movedChildIds.has(o.child.id)) return false;
            if (movedMarkerIds.has(o.marker.id)) return false;
            if (!canGo(overdueItem.child, o.marker)) return false;
            if (!canGo(o.child, overdueItem.marker)) return false;
            return true;
        });

        if (swapPartner) {
            movedChildIds.add(overdueItem.child.id);
            movedChildIds.add(swapPartner.child.id);
            movedMarkerIds.add(overdueItem.marker.id);
            movedMarkerIds.add(swapPartner.marker.id);

            moves.push({ childId: overdueItem.child.id, to: swapPartner.marker.id, state: swapPartner.marker.positionType });
            moves.push({ childId: swapPartner.child.id, to: overdueItem.marker.id, state: 'standing' });
            return;
        }

        // ثانياً: نبحث عن شخص واقف تاني (rotate بين الواقفين)
        swapPartner = others.find(o => {
            if (movedChildIds.has(o.child.id)) return false;
            if (movedMarkerIds.has(o.marker.id)) return false;
            if (o.marker.positionType !== 'standing') return false;
            if (!canGo(overdueItem.child, o.marker)) return false;
            if (!canGo(o.child, overdueItem.marker)) return false;
            return true;
        });

        if (swapPartner) {
            movedChildIds.add(overdueItem.child.id);
            movedChildIds.add(swapPartner.child.id);
            movedMarkerIds.add(overdueItem.marker.id);
            movedMarkerIds.add(swapPartner.marker.id);

            moves.push({ childId: overdueItem.child.id, to: swapPartner.marker.id, state: 'standing' });
            moves.push({ childId: swapPartner.child.id, to: overdueItem.marker.id, state: 'standing' });
        }
    });

    if (moves.length === 0) return;
    executeMoves(moves, now);
    ui.showNotification(`تبديل تلقائي: ${moves.length / 2} شخص ⏰`, 'warning');
}

// ===== تنفيذ الحركات =====
function executeMoves(moves, now) {
    const movedIds = new Set(moves.map(m => m.childId));

    movedIds.forEach(id => {
        storage.data.markers.forEach(m => { if (m.childId === id) m.childId = null; });
    });

    moves.forEach(m => {
        const child = storage.getChild(m.childId);
        if (child) { child.currentMarkerId = m.to; child.placedAt = now; child.state = m.state; child.shiftStatus = 'active'; }
        const marker = storage.getMarker(m.to);
        if (marker) marker.childId = m.childId;
    });

    storage.saveData();

    const movedMarkerIds = new Set();
    moves.forEach(m => { movedMarkerIds.add(m.to); });
    storage.getMarkers().forEach(m => {
        if (!movedMarkerIds.has(m.id)) return;
        const el = document.querySelector(`[data-marker-id="${m.id}"]`);
        if (el) { el.classList.add('rotating'); setTimeout(() => el.classList.remove('rotating'), 600); }
    });

    setTimeout(renderAll, 300);
}

function handleClearAll() {
    ui.openConfirmModal('هل أنت متأكد من مسح جميع البيانات؟ لا يمكن التراجع عن هذا الإجراء!', () => {
        storage.clearAll();
        ui.showNotification('تم مسح جميع البيانات', 'success');
        renderAll();
    });
}

/**
 * بدء وضع تبديل مكانين
 */
function handleSwapTwoPlaces() {
    swapMode = true;
    firstSelectedMarker = null;
    secondSelectedMarker = null;

    // تحديث واجهة المستخدم
    document.getElementById('swapTwoPlacesBtn').style.display = 'none';
    document.getElementById('cancelSwapBtn').style.display = 'inline-flex';
    document.getElementById('swapSelectionInfo').style.display = 'inline';
    document.getElementById('swapSelectionInfo').textContent = 'اختر المكان الأول';

    // إضافة تأثير بصري على جميع الأماكن
    document.querySelectorAll('.marker').forEach(marker => {
        marker.classList.add('selecting');
    });

    ui.showNotification('وضع التبديل: اختر المكان الأول', 'info');
}

/**
 * إلغاء وضع التبديل
 */
function cancelSwapMode() {
    swapMode = false;
    firstSelectedMarker = null;
    secondSelectedMarker = null;

    // إعادة واجهة المستخدم
    document.getElementById('swapTwoPlacesBtn').style.display = 'inline-flex';
    document.getElementById('cancelSwapBtn').style.display = 'none';
    document.getElementById('swapSelectionInfo').style.display = 'none';

    // إزالة التأثيرات البصرية
    document.querySelectorAll('.marker').forEach(marker => {
        marker.classList.remove('selecting', 'selected-first', 'selected-second');
    });

    ui.showNotification('تم إلغاء وضع التبديل', 'info');
}

/**
 * معالجة النقر على مكان في وضع التبديل
 */
function handleMarkerClickInSwapMode(markerId) {
    const marker = storage.getMarker(markerId);

    if (!firstSelectedMarker) {
        // اختيار المكان الأول
        firstSelectedMarker = marker;
        document.getElementById('swapSelectionInfo').textContent = 'اختر المكان الثاني';

        // إضافة تأثير بصري
        const markerElement = document.querySelector(`[data-marker-id="${markerId}"]`);
        if (markerElement) {
            markerElement.classList.remove('selecting');
            markerElement.classList.add('selected-first');
        }

        const markerName = marker.name || 'المكان الأول';
        ui.showNotification(`تم اختيار ${markerName}، اختر المكان الثاني`, 'info');
    } else if (!secondSelectedMarker) {
        // اختيار المكان الثاني
        secondSelectedMarker = marker;

        // إضافة تأثير بصري
        const markerElement = document.querySelector(`[data-marker-id="${markerId}"]`);
        if (markerElement) {
            markerElement.classList.remove('selecting');
            markerElement.classList.add('selected-second');
        }

        // تأكيد التبديل
        const firstName = firstSelectedMarker.name || 'المكان الأول';
        const secondName = marker.name || 'المكان الثاني';

        ui.openConfirmModal(
            `هل تريد تبديل الأشخاص بين:\n• ${firstName}\n• ${secondName}؟`,
            () => {
                performSwap();
            }
        );
    }
}

/**
 * تنفيذ التبديل بين مكانين
 */
function performSwap() {
    if (!firstSelectedMarker || !secondSelectedMarker) {
        ui.showNotification('لم يتم اختيار المكانين', 'error');
        cancelSwapMode();
        return;
    }

    const firstName = firstSelectedMarker.name || 'المكان الأول';
    const secondName = secondSelectedMarker.name || 'المكان الثاني';

    // الحصول على الأشخاص في المكانين
    const firstChildId = firstSelectedMarker.childId;
    const secondChildId = secondSelectedMarker.childId;

    // التحقق من توافق الأنواع
    if (firstChildId && secondChildId) {
        const firstChild = storage.getChild(firstChildId);
        const secondChild = storage.getChild(secondChildId);

        // التحقق من أن النوع متوافق مع المكان
        if (firstSelectedMarker.type === 'boys' && firstChild.gender !== 'boy') {
            ui.showNotification('هذا المكان للأولاد فقط', 'error');
            cancelSwapMode();
            return;
        }
        if (firstSelectedMarker.type === 'girls' && firstChild.gender !== 'girl') {
            ui.showNotification('هذا المكان للبنات فقط', 'error');
            cancelSwapMode();
            return;
        }
        if (secondSelectedMarker.type === 'boys' && secondChild.gender !== 'boy') {
            ui.showNotification('هذا المكان للأولاد فقط', 'error');
            cancelSwapMode();
            return;
        }
        if (secondSelectedMarker.type === 'girls' && secondChild.gender !== 'girl') {
            ui.showNotification('هذا المكان للبنات فقط', 'error');
            cancelSwapMode();
            return;
        }
    }

    // تبديل الأشخاص
    if (firstChildId) {
        const secondMarker = storage.getMarker(secondSelectedMarker.id);
        const newState = secondMarker && secondMarker.positionType === 'standing' ? 'standing' : 'sitting';

        storage.updateChild(firstChildId, { currentMarkerId: secondSelectedMarker.id, placedAt: Date.now(), state: newState });
        storage.updateMarker(secondSelectedMarker.id, { childId: firstChildId });
    } else {
        storage.updateMarker(secondSelectedMarker.id, { childId: null });
    }

    if (secondChildId) {
        const firstMarker = storage.getMarker(firstSelectedMarker.id);
        const newState = firstMarker && firstMarker.positionType === 'standing' ? 'standing' : 'sitting';

        storage.updateChild(secondChildId, { currentMarkerId: firstSelectedMarker.id, placedAt: Date.now(), state: newState });
        storage.updateMarker(firstSelectedMarker.id, { childId: secondChildId });
    } else {
        storage.updateMarker(firstSelectedMarker.id, { childId: null });
    }

    // إضافة تأثير بصري
    const firstElement = document.querySelector(`[data-marker-id="${firstSelectedMarker.id}"]`);
    const secondElement = document.querySelector(`[data-marker-id="${secondSelectedMarker.id}"]`);

    if (firstElement) firstElement.classList.add('rotating');
    if (secondElement) secondElement.classList.add('rotating');

    setTimeout(() => {
        if (firstElement) firstElement.classList.remove('rotating');
        if (secondElement) secondElement.classList.remove('rotating');
    }, 500);

    // الخروج من وضع التبديل
    cancelSwapMode();

    // إعادة رسم الواجهة
    renderAll();

    // رسالة نجاح
    if (firstChildId || secondChildId) {
        ui.showNotification(`تم تبديل الأشخاص بين ${firstName} و ${secondName}`, 'success');
    } else {
        ui.showNotification(`لا يوجد أشخاص للتبديل بين ${firstName} و ${secondName}`, 'warning');
    }
}

/**
 * عرض جميع البيانات
 */
function renderAll() {
    const markers = storage.getMarkers();
    const children = storage.getChildren();

    // عرض النقاط
    ui.renderMarkers(markers, children);

    // عرض قائمة الأشخاص
    ui.renderShiftPersonsList(children, (child) => {
        ui.openChildModal(child);
    });

    // عرض قائمة الانتظار (الجاهزين)
    ui.renderWaitingList();

    // تحديث الإحصائيات
    const stats = storage.getStatistics();
    ui.updateStatistics(stats);

    // تحديث مسؤولي المناوبات
    loadShiftManagers();

    // تحديث الملاحظات
    loadNotes();

    // فحص الشيفتات المنتهية
    checkFinishedShifts();

    // ===== جديد: عرض طلبات الاستراحة والمناوبات =====
    renderBreakRequests();
    ui.renderShiftsManagement();
}

/**
 * تحميل مسؤولي المناوبات
 */
function loadShiftManagers() {
    const managers = storage.getShiftManagers();
    const children = storage.getChildren();

    // تعبئة القوائم المنسدلة بالأطفال
    const selects = ['morningManager', 'eveningManager', 'nightManager'];
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">-- اختر المسؤول --</option>';
        children.forEach(child => {
            const option = document.createElement('option');
            option.value = child.id;
            option.textContent = child.name;
            select.appendChild(option);
        });
    });

    // تحديد القيم المحفوظة
    document.getElementById('morningManager').value = managers.morning || '';
    document.getElementById('eveningManager').value = managers.evening || '';
    document.getElementById('nightManager').value = managers.night || '';
}

/**
 * حفظ مسؤولي المناوبات
 */
function handleSaveShiftManagers() {
    const managers = {
        morning: document.getElementById('morningManager').value,
        evening: document.getElementById('eveningManager').value,
        night: document.getElementById('nightManager').value
    };

    storage.updateShiftManagers(managers);
    ui.showNotification('تم حفظ مسؤولي المناوبات بنجاح', 'success');
}

/**
 * تحميل الملاحظات
 */
function loadNotes() {
    const notes = storage.getNotes();
    document.getElementById('notesTextarea').value = notes;
}

/**
 * حفظ الملاحظات
 */
function handleSaveNotes() {
    const notes = document.getElementById('notesTextarea').value;
    storage.updateNotes(notes);
    ui.showNotification('تم حفظ الملاحظات بنجاح', 'success');
}

/**
 * الحصول على اسم الطفل من المعرف
 */
function getChildName(childId) {
    if (!childId) return 'غير محدد';
    const child = storage.getChild(childId);
    return child ? child.name : 'غير محدد';
}

/**
 * تحميل قائمة القوالب
 */
function loadTemplatesList() {
    const templates = storage.getTemplates();
    const container = document.getElementById('templatesList');

    if (templates.length === 0) {
        container.innerHTML = '<div class="templates-empty">لا توجد قوالب محفوظة</div>';
        return;
    }

    container.innerHTML = templates.map(template => `
        <div class="template-item" data-template-id="${template.id}">
            <div class="template-item-info">
                <div class="template-item-name">${template.name}</div>
                <div class="template-item-count">${template.markers.length} أماكن</div>
            </div>
            <div class="template-item-actions">
                <button class="template-item-btn load" onclick="loadTemplate('${template.id}')" title="تحميل القالب">
                    ✓
                </button>
                <button class="template-item-btn delete" onclick="deleteTemplate('${template.id}')" title="حذف القالب">
                    ✕
                </button>
            </div>
        </div>
    `).join('');
}

/**
 * فتح نافذة حفظ القالب
 */
function openSaveTemplateModal() {
    const markers = storage.getMarkers();
    if (markers.length === 0) {
        ui.showNotification('لا توجد أماكن لحفظها كقالب', 'warning');
        return;
    }

    // عرض معاينة الأماكن
    const preview = document.getElementById('templatePreview');
    preview.innerHTML = markers.map(marker => `
        <div class="template-preview-item">
            <div class="template-preview-dot ${marker.type}"></div>
            <span>${marker.name || 'مكان بدون اسم'}</span>
            <span style="color: var(--text-muted); font-size: 10px;">(${getMarkerTypeText(marker.type)})</span>
        </div>
    `).join('');

    // إعادة تعيين النموذج
    document.getElementById('templateName').value = '';
    document.getElementById('templateModal').classList.add('active');
}

/**
 * الحصول على نص نوع المكان
 */
function getMarkerTypeText(type) {
    switch (type) {
        case 'girls': return 'بنات';
        case 'boys': return 'أولاد';
        case 'mixed': return 'مختلط';
        default: return 'غير محدد';
    }
}

/**
 * معالجة حفظ القالب
 */
function handleSaveTemplate(e) {
    e.preventDefault();

    const name = document.getElementById('templateName').value.trim();
    if (!name) {
        ui.showNotification('يرجى إدخال اسم القالب', 'error');
        return;
    }

    const template = storage.saveTemplate(name);
    if (template) {
        ui.showNotification(`تم حفظ القالب "${name}" بنجاح`, 'success');
        closeModal('templateModal');
        loadTemplatesList();
        document.getElementById('templatesMenu').classList.remove('active');
    } else {
        ui.showNotification('فشل حفظ القالب', 'error');
    }
}

/**
 * تحميل قالب
 */
function loadTemplate(templateId) {
    ui.openConfirmModal('سيتم استبدال جميع الأماكن الحالية بمواضع القالب. هل أنت متأكد؟', () => {
        const result = storage.loadTemplate(templateId);
        if (result) {
            ui.showNotification(`تم تحميل القالب "${result.template.name}" بنجاح`, 'success');
            loadTemplatesList();
            renderAll();
            document.getElementById('templatesMenu').classList.remove('active');
        } else {
            ui.showNotification('فشل تحميل القالب', 'error');
        }
    });
}

/**
 * حذف قالب
 */
function deleteTemplate(templateId) {
    ui.openConfirmModal('هل أنت متأكد من حذف هذا القالب؟', () => {
        if (storage.deleteTemplate(templateId)) {
            ui.showNotification('تم حذف القالب بنجاح', 'success');
            loadTemplatesList();
        } else {
            ui.showNotification('فشل حذف القالب', 'error');
        }
    });
}

// ===== قوالب الأشخاص =====

/**
 * تحميل قائمة قوالب الأشخاص
 */
function loadPeopleTemplatesList() {
    const templates = storage.getPeopleTemplates();
    const container = document.getElementById('peopleTemplatesList');

    if (templates.length === 0) {
        container.innerHTML = '<div class="templates-empty">لا توجد قوالب محفوظة</div>';
        return;
    }

    container.innerHTML = templates.map(template => `
        <div class="template-item" data-template-id="${template.id}">
            <div class="template-item-info">
                <div class="template-item-name">${template.name}</div>
                <div class="template-item-count">${template.people.length} أشخاص</div>
            </div>
            <div class="template-item-actions">
                <button class="template-item-btn load" onclick="loadPeopleTemplate('${template.id}')" title="تحميل الكل">
                    ✓
                </button>
                <button class="template-item-btn delete" onclick="deletePeopleTemplate('${template.id}')" title="حذف القالب">
                    ✕
                </button>
            </div>
        </div>
    `).join('');
}

/**
 * فتح نافذة حفظ قالب الأشخاص
 */
function openSavePeopleTemplateModal() {
    const children = storage.getChildren();
    if (children.length === 0) {
        ui.showNotification('لا يوجد أشخاص لحفظهم كقالب', 'warning');
        return;
    }

    // عرض قائمة الأشخاص مع checkboxes
    const container = document.getElementById('peopleCheckboxes');
    container.innerHTML = children.map(child => `
        <label class="people-checkbox-item">
            <input type="checkbox" name="peopleCheckbox" value="${child.id}" checked>
            <div class="people-checkbox-icon ${child.gender}">
                ${child.photoType === 'icon' ? child.photo : (child.gender === 'girl' ? '👧' : '👦')}
            </div>
            <span class="people-checkbox-name">${child.name}</span>
            <span class="people-checkbox-gender">${child.gender === 'girl' ? 'بنت' : 'ولد'}</span>
        </label>
    `).join('');

    // إعادة تعيين النموذج
    document.getElementById('peopleTemplateName').value = '';
    document.getElementById('selectAllPeople').checked = true;
    document.getElementById('peopleTemplateModal').classList.add('active');
}

/**
 * معالجة حفظ قالب الأشخاص
 */
function handleSavePeopleTemplate(e) {
    e.preventDefault();

    const name = document.getElementById('peopleTemplateName').value.trim();
    if (!name) {
        ui.showNotification('يرجى إدخال اسم القالب', 'error');
        return;
    }

    // الحصول على الأشخاص المحددين
    const checkboxes = document.querySelectorAll('input[name="peopleCheckbox"]:checked');
    const selectedIds = Array.from(checkboxes).map(cb => cb.value);

    if (selectedIds.length === 0) {
        ui.showNotification('يرجى اختيار شخص واحد على الأقل', 'error');
        return;
    }

    const template = storage.savePeopleTemplate(name, selectedIds);
    if (template) {
        ui.showNotification(`تم حفظ القالب "${name}" بنجاح (${template.people.length} أشخاص)`, 'success');
        closeModal('peopleTemplateModal');
        loadPeopleTemplatesList();
        document.getElementById('peopleTemplatesMenu').classList.remove('active');
    } else {
        ui.showNotification('فشل حفظ القالب', 'error');
    }
}

/**
 * تحميل قالب الأشخاص (عرض الأشخاص للإضافة واحد واحد)
 */
function loadPeopleTemplate(templateId) {
    const template = storage.getPeopleTemplates().find(t => t.id === templateId);
    if (!template) return;

    // إنشاء نافذة منبثقة لعرض الأشخاص
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.id = 'loadPeopleModal';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
            <h3 style="display: flex; align-items: center; gap: 10px;">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                </svg>
                ${template.name}
            </h3>
            <div style="margin-bottom: 15px;">
                <button class="btn btn-primary" id="addAllPeopleBtn" style="width: 100%;">
                    إضافة الجميع (${template.people.length} أشخاص)
                </button>
            </div>
            <div class="people-to-add-list">
                ${template.people.map((person, index) => `
                    <div class="person-to-add-item" data-index="${index}">
                        <div class="people-checkbox-icon ${person.gender}">
                            ${person.photoType === 'icon' ? person.photo : (person.gender === 'girl' ? '👧' : '👦')}
                        </div>
                        <span class="people-checkbox-name">${person.name}</span>
                        <span class="people-checkbox-gender">${person.gender === 'girl' ? 'بنت' : 'ولد'}</span>
                        <button class="btn btn-primary btn-sm add-person-btn" data-index="${index}" style="padding: 4px 12px; font-size: 11px;">
                            إضافة
                        </button>
                    </div>
                `).join('')}
            </div>
            <div class="form-actions" style="margin-top: 15px;">
                <button class="btn btn-secondary" onclick="closeModal('loadPeopleModal')">إغلاق</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // إغلاق النافذة عند النقر خارجها
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });

    // أحداث الأزرار
    document.getElementById('addAllPeopleBtn').addEventListener('click', () => {
        const added = storage.loadAllPeopleFromTemplate(templateId);
        if (added) {
            ui.showNotification(`تم إضافة ${added.length} أشخاص بنجاح`, 'success');
            renderAll();
            modal.remove();
        }
    });

    document.querySelectorAll('.add-person-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const index = parseInt(btn.dataset.index);
            const person = template.people[index];

            // التحقق من عدم وجود الشخص مسبقاً
            const existingChildren = storage.getChildren();
            const exists = existingChildren.some(c => c.name === person.name && c.gender === person.gender);

            if (exists) {
                ui.showNotification(`${person.name} موجود مسبقاً`, 'warning');
                return;
            }

            const added = storage.loadPersonFromTemplate(templateId, index);
            if (added) {
                ui.showNotification(`تم إضافة ${added.name}`, 'success');
                btn.textContent = 'تمت الإضافة ✓';
                btn.disabled = true;
                btn.style.background = 'var(--success-color)';
                renderAll();
            }
        });
    });
}

/**
 * حذف قالب الأشخاص
 */
function deletePeopleTemplate(templateId) {
    ui.openConfirmModal('هل أنت متأكد من حذف هذا القالب؟', () => {
        if (storage.deletePeopleTemplate(templateId)) {
            ui.showNotification('تم حذف القالب بنجاح', 'success');
            loadPeopleTemplatesList();
        } else {
            ui.showNotification('فشل حذف القالب', 'error');
        }
    });
}

// جعل الدوال عامة للاستدعاء من HTML
window.loadTemplate = loadTemplate;
window.deleteTemplate = deleteTemplate;
window.loadPeopleTemplate = loadPeopleTemplate;
window.deletePeopleTemplate = deletePeopleTemplate;
window.setDuration = setDuration;

/**
 * إنشاء جدول المناوبات لمدة 24 ساعة
 * منطق مبسط: وقف ساعتين، قعد ساعة
 */
function generateScheduleTable() {
    const settings = storage.getSettings();
    const scheduleStart = settings.scheduleStart || 0;
    const scheduleDuration = settings.scheduleDuration || 120;
    const swapIntervalHours = scheduleDuration / 60;

    const allMarkers = storage.getMarkers().sort((a, b) => {
        if (a.y !== b.y) return a.y - b.y;
        return a.x - b.x;
    });

    const markersWithChildren = allMarkers.filter(marker => marker.childId);

    if (markersWithChildren.length === 0) {
        return { markers: [], schedule: [], hasData: false, warnings: [] };
    }

    const totalIntervals = 24;
    const warnings = [];
    const schedule = [];

    const standingCount = markersWithChildren.filter(m => m.positionType === 'standing').length;
    const sittingCount = markersWithChildren.filter(m => m.positionType === 'sitting').length;

    const childState = {};
    markersWithChildren.forEach(marker => {
        const child = storage.getChild(marker.childId);
        if (child) {
            childState[child.id] = {
                child,
                currentMarkerId: marker.id,
                consecutiveStandingHours: 0,
                maxConsecutiveStanding: 0
            };
        }
    });

    let markerOccupancy = {};
    markersWithChildren.forEach(m => {
        markerOccupancy[m.id] = m.childId;
    });

    let nextSwapHour = swapIntervalHours;

    for (let hour = 0; hour < totalIntervals; hour++) {
        const hour24 = (scheduleStart + hour) % 24;
        const period = hour24 >= 12 ? 'PM' : 'AM';
        const hour12 = hour24 === 0 ? 12 : (hour24 > 12 ? hour24 - 12 : hour24);
        const timeLabel = `${hour12}:00 ${period}`;

        Object.values(childState).forEach(entry => {
            const marker = markersWithChildren.find(m => m.id === entry.currentMarkerId);
            if (marker && marker.positionType === 'standing') {
                entry.consecutiveStandingHours++;
                if (entry.consecutiveStandingHours > entry.maxConsecutiveStanding) {
                    entry.maxConsecutiveStanding = entry.consecutiveStandingHours;
                }
            } else {
                entry.consecutiveStandingHours = 0;
            }
        });

        if (hour > 0 && Math.abs(hour - nextSwapHour) < 0.001) {
            const standing = [];
            const sitting = [];

            Object.values(childState).forEach(entry => {
                const marker = markersWithChildren.find(m => m.id === entry.currentMarkerId);
                if (!marker) return;
                if (marker.positionType === 'standing') {
                    standing.push(entry);
                } else {
                    sitting.push(entry);
                }
            });

            const canSwap = (sEntry, sitEntry) => {
                const sMarker = markersWithChildren.find(m => m.id === sEntry.currentMarkerId);
                const sitMarker = markersWithChildren.find(m => m.id === sitEntry.currentMarkerId);
                if (!sMarker || !sitMarker) return false;
                if (sEntry.child.gender === 'girl' && sitMarker.type === 'boys') return false;
                if (sEntry.child.gender === 'boy' && sitMarker.type === 'girls') return false;
                if (sitEntry.child.gender === 'girl' && sMarker.type === 'boys') return false;
                if (sitEntry.child.gender === 'boy' && sMarker.type === 'girls') return false;
                return true;
            };

            const usedStanding = new Set();
            const usedSitting = new Set();

            standing.forEach(sEntry => {
                if (usedStanding.has(sEntry.child.id)) return;
                const sitEntry = sitting.find(x => !usedSitting.has(x.child.id) && canSwap(sEntry, x));
                if (sitEntry) {
                    usedStanding.add(sEntry.child.id);
                    usedSitting.add(sitEntry.child.id);
                    const oldStandingId = sEntry.currentMarkerId;
                    const oldSittingId = sitEntry.currentMarkerId;
                    markerOccupancy[oldStandingId] = sitEntry.child.id;
                    markerOccupancy[oldSittingId] = sEntry.child.id;
                    sEntry.currentMarkerId = oldSittingId;
                    sitEntry.currentMarkerId = oldStandingId;
                    sEntry.consecutiveStandingHours = 0;
                    sitEntry.consecutiveStandingHours = 0;
                }
            });

            standing.forEach(sEntry => {
                if (!usedStanding.has(sEntry.child.id) && sEntry.consecutiveStandingHours >= 2) {
                    if (!warnings.find(w => w.childId === sEntry.child.id)) {
                        warnings.push({
                            childId: sEntry.child.id,
                            childName: sEntry.child.name,
                            consecutiveHours: sEntry.consecutiveStandingHours,
                            message: `${sEntry.child.name} هيوقف أكتر من ساعتين (عجز أماكن جلوس)`
                        });
                    }
                }
            });

            nextSwapHour += swapIntervalHours;
        }

        const rowAssignments = markersWithChildren.map((marker, markerIndex) => {
            const childId = markerOccupancy[marker.id];
            const child = childId ? storage.getChild(childId) : null;
            const entry = child ? childState[child.id] : null;
            const isStanding = marker.positionType === 'standing';
            const consecutive = entry ? entry.consecutiveStandingHours : 0;

            return {
                markerId: marker.id,
                markerName: marker.name || `مكان ${markerIndex + 1}`,
                child: child,
                isStanding: isStanding,
                consecutiveStanding: consecutive,
                hasStandingWarning: isStanding && consecutive >= 2
            };
        });

        schedule.push({
            time: timeLabel,
            assignments: rowAssignments,
            interval: hour
        });
    }

    Object.values(childState).forEach(entry => {
        if (entry.maxConsecutiveStanding >= 2) {
            if (!warnings.find(w => w.childId === entry.child.id)) {
                warnings.push({
                    childId: entry.child.id,
                    childName: entry.child.name,
                    consecutiveHours: entry.maxConsecutiveStanding,
                    message: `${entry.child.name} وقف ${entry.maxConsecutiveStanding} ساعات متتالية`
                });
            }
        }
    });

    if (standingCount > sittingCount) {
        warnings.push({
            childId: null,
            childName: 'النظام',
            isSystem: true,
            message: `عجز: ${standingCount} أماكن وقوف و ${sittingCount} أماكن جلوس - ${standingCount - sittingCount} أشخاص هيوقفوا أكتر من ساعتين`
        });
    }

    return {
        markers: markersWithChildren,
        schedule: schedule,
        hasData: true,
        warnings: warnings
    };
}

/**
 * عرض جدول المناوبات
 */
function displayScheduleTable() {
    const scheduleData = generateScheduleTable();
    const container = document.getElementById('scheduleContent');

    const { markers, schedule, hasData, warnings } = scheduleData;

    if (!hasData || markers.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 15px; opacity: 0.5;">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
                <p style="font-size: 16px;">لا توجد مناوبات للعرض</p>
                <p style="font-size: 14px; margin-top: 10px;">تأكد من إضافة أماكن وربطها بأشخاص</p>
            </div>
        `;
        return;
    }

    // الحصول على الأشخاص الحاليين
    const currentChildren = markers.map(marker => {
        const child = storage.getChild(marker.childId);
        return {
            markerName: marker.name || `مكان`,
            childName: child ? child.name : 'لا يوجد'
        };
    });

    // إضافة ملخص عن الوضع الحالي
    const managers = storage.getShiftManagers();
    const notes = storage.getNotes();

    let summaryHTML = `
        <div style="background: var(--bg-secondary); padding: 15px; border-radius: var(--radius); margin-bottom: 20px; border: 1px solid var(--border-color);">
            <h4 style="margin-bottom: 10px; color: var(--primary-color);">الوضع الحالي (${markers.length} مكان):</h4>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
                ${currentChildren.map(item => `
                    <div style="padding: 8px; background: var(--bg-tertiary); border-radius: var(--radius-sm); font-size: 13px;">
                        <strong style="color: var(--primary-color);">${item.markerName}:</strong>
                        <span style="color: var(--text-primary);">${item.childName}</span>
                    </div>
                `).join('')}
            </div>
            <p style="margin-top: 10px; font-size: 13px; color: var(--text-muted);">
                الوقوف: حد أقصى ساعتين | الجلوس: حد أقصى ساعة | فحص تلقائي كل 15 دقيقة
                ${(() => {
                    const startHour = storage.getSettings().scheduleStart || 0;
                    const period = startHour >= 12 ? 'PM' : 'AM';
                    const hour12 = startHour === 0 ? 12 : (startHour > 12 ? startHour - 12 : startHour);
                    return ` (يبدأ من ${hour12} ${period})`;
                })()}
            </p>
        </div>

        <div style="background: var(--bg-secondary); padding: 15px; border-radius: var(--radius); margin-bottom: 20px; border: 1px solid var(--border-color);">
            <h4 style="margin-bottom: 10px; color: var(--kidz-orange); display: flex; align-items: center; gap: 8px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                </svg>
                مسؤولي المناوبات
            </h4>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
                <div style="padding: 10px; background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%); border-radius: var(--radius-sm); text-align: center;">
                    <div style="font-size: 11px; color: #856404; margin-bottom: 4px;">☀️ الصباحي (8 ص - 2 م)</div>
                    <div style="font-weight: 700; color: #856404; font-size: 13px;">${getChildName(managers.morning)}</div>
                </div>
                <div style="padding: 10px; background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%); border-radius: var(--radius-sm); text-align: center;">
                    <div style="font-size: 11px; color: #856404; margin-bottom: 4px;">🌅 المسائي (2 م - 10 م)</div>
                    <div style="font-weight: 700; color: #856404; font-size: 13px;">${getChildName(managers.evening)}</div>
                </div>
                <div style="padding: 10px; background: linear-gradient(135deg, #d4d4d4 0%, #a8a8a8 100%); border-radius: var(--radius-sm); text-align: center;">
                    <div style="font-size: 11px; color: #555; margin-bottom: 4px;">🌙 الليل (10 م - 8 ص)</div>
                    <div style="font-weight: 700; color: #555; font-size: 13px;">${getChildName(managers.night)}</div>
                </div>
            </div>
        </div>
    `;

    // إضافة الملاحظات إذا وجدت
    if (notes && notes.trim()) {
        summaryHTML += `
            <div style="background: var(--bg-secondary); padding: 15px; border-radius: var(--radius); margin-bottom: 20px; border: 1px solid var(--border-color); border-right: 4px solid var(--kidz-pink);">
                <h4 style="margin-bottom: 10px; color: var(--kidz-pink); display: flex; align-items: center; gap: 8px;">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    ملاحظات
                </h4>
                <p style="color: var(--text-primary); font-size: 13px; line-height: 1.8; white-space: pre-wrap; margin: 0;">${notes}</p>
            </div>
        `;
    }

    // إضافة التحذيرات إذا وجدت
    if (warnings && warnings.length > 0) {
        const systemWarnings = warnings.filter(w => w.isSystem);
        const personWarnings = warnings.filter(w => !w.isSystem);

        summaryHTML += `
            <div style="background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%); padding: 15px; border-radius: var(--radius); margin-bottom: 15px; border: 2px solid #ffc107;">
                <h4 style="margin-bottom: 10px; color: #856404; display: flex; align-items: center; gap: 8px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#856404" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                        <line x1="12" y1="9" x2="12" y2="13"></line>
                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                    تحذيرات (${warnings.length})
                </h4>
                ${systemWarnings.length > 0 ? `
                    <div style="background: rgba(220,53,69,0.1); border: 1px solid #dc3545; border-radius: var(--radius-sm); padding: 10px; margin-bottom: 10px;">
                        ${systemWarnings.map(w => `
                            <p style="color: #dc3545; font-size: 14px; font-weight: 700; margin: 0;">⚠️ ${w.message}</p>
                        `).join('')}
                    </div>
                ` : ''}
                ${personWarnings.length > 0 ? `
                    <ul style="list-style: none; padding: 0; margin: 0;">
                        ${personWarnings.map(w => `
                            <li style="padding: 8px 0; color: #856404; font-size: 14px; border-bottom: 1px solid rgba(133, 100, 4, 0.2); display: flex; align-items: center; gap: 8px;">
                                <span style="background: #dc3545; color: white; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">${w.consecutiveHours} س</span>
                                <span><strong>${w.childName}</strong> هيوقف ${w.consecutiveHours} ساعات متتالية (عجز أماكن جلوس)</span>
                            </li>
                        `).join('')}
                    </ul>
                ` : ''}
            </div>
        `;

        // ===== حلول مقترحة =====
        const solutions = [];

        // حل 1: إضافة أشخاص جدد
        const allChildren = storage.getChildren();
        const childrenInMarkers = markers.map(m => m.childId).filter(Boolean);
        const freeChildren = allChildren.filter(c => !childrenInMarkers.includes(c.id));

        if (freeChildren.length > 0) {
            // حساب عدد أماكن الوقوف والجلوس
            const standingMarkers = markers.filter(m => m.positionType === 'standing');
            const sittingMarkers = markers.filter(m => m.positionType === 'sitting');

            if (standingMarkers.length > sittingMarkers.length) {
                solutions.push({
                    type: 'add',
                    icon: '👤',
                    title: 'إضافة شخص في مكان جلوس',
                    description: `عندك ${freeChildren.length} أشخاص مش في أماكن. ممكن تضيف واحد في مكان جلوس عشان يكسر الوقوف المتتالي`,
                    children: freeChildren.map(c => c.name)
                });
            }
        }

        // حل 2: تبديل نوع المكان
        const standingCount = markers.filter(m => m.positionType === 'standing').length;
        const sittingCount = markers.filter(m => m.positionType === 'sitting').length;

        if (standingCount > sittingCount) {
            solutions.push({
                type: 'change-type',
                icon: '🪑',
                title: 'تغيير مكان وقوف لجلوس',
                description: `عندك ${standingCount} أماكن وقوف و ${sittingCount} أماكن جلوس. غير مكان وقوف لجلوس عشان التوازن`
            });
        }

        // حل 3: تقليص مدة المناوبة
        const currentDuration = storage.getSettings().scheduleDuration || 120;
        if (currentDuration >= 60) {
            solutions.push({
                type: 'reduce-duration',
                icon: '⏱️',
                title: 'تقليص مدة المناوبة',
                description: `المدة الحالية ${currentDuration} دقيقة. لو قللتها لـ 30 أو 45 دقيقة، التبديل هيكون أسرع والوقوف المتتالي هيقل`
            });
        }

        // حل 4: تبديل يدوي
        solutions.push({
            type: 'manual-swap',
            icon: '🔄',
            title: 'تبديل يدوي',
            description: 'استخدم زر "تبديل بين مكانين" عشان تبدل الشخص اللي واقف مع حد قاعد'
        });

        // عرض الحلول
        if (solutions.length > 0) {
            summaryHTML += `
                <div style="background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%); padding: 15px; border-radius: var(--radius); margin-bottom: 20px; border: 2px solid #17a2b8;">
                    <h4 style="margin-bottom: 10px; color: #0c5460; display: flex; align-items: center; gap: 8px;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0c5460" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                            <line x1="12" y1="17" x2="12.01" y2="17"></line>
                        </svg>
                        حلول مقترحة (${solutions.length})
                    </h4>
                    <div style="display: grid; gap: 10px;">
                        ${solutions.map((sol, idx) => `
                            <div style="background: rgba(255,255,255,0.7); padding: 12px; border-radius: var(--radius-sm); border: 1px solid rgba(12, 84, 96, 0.2);">
                                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                                    <span style="font-size: 18px;">${sol.icon}</span>
                                    <strong style="color: #0c5460; font-size: 14px;">${sol.title}</strong>
                                </div>
                                <p style="color: #0c5460; font-size: 13px; margin: 0; line-height: 1.5;">${sol.description}</p>
                                ${sol.children ? `
                                    <div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap;">
                                        ${sol.children.map(name => `
                                            <span style="background: #17a2b8; color: white; padding: 2px 8px; border-radius: 12px; font-size: 11px;">${name}</span>
                                        `).join('')}
                                    </div>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

    } else {
        summaryHTML += `
            <div style="background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%); padding: 15px; border-radius: var(--radius); margin-bottom: 20px; border: 2px solid #28a745;">
                <h4 style="color: #155724; display: flex; align-items: center; gap: 8px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#155724" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                    ممتاز! لا يوجد وقوف متتالي طويل
                </h4>
                <p style="color: #155724; font-size: 14px; margin-top: 5px;">جميع الأشخاص هيتنقلوا بشكل متساوي - لا حد هيقف ساعاتين ورا بعض</p>
            </div>
        `;
    }

    // إنشاء رؤوس الجدول ديناميكياً
    const headersHTML = markers.map((marker, index) => {
        return `<th style="min-width: 120px;">${marker.name || `مكان ${index + 1}`}</th>`;
    }).join('');

    // إنشاء الجدول
    let tableHTML = `
        <div class="schedule-scroll-wrapper">
            <div class="scroll-hint" id="scrollHint">
                <span>◀ اسحب يمين/شمال لرؤية كل الأماكن ▶</span>
            </div>
            <table class="schedule-table">
                <thead>
                    <tr>
                        <th>#</th>
                        <th style="min-width: 80px;">الوقت</th>
                        ${headersHTML}
                    </tr>
                </thead>
                <tbody>
    `;

    schedule.forEach((entry, rowIndex) => {
        const cellsHTML = entry.assignments.map(assignment => {
            if (assignment.child) {
                const gender = assignment.child.gender;
                let bgClass = gender === 'girl' ? 'schedule-base' : 'schedule-post';

                // إضافة كلاس تحذيري إذا كان هناك وقوف متتالي
                if (assignment.hasStandingWarning) {
                    bgClass += ' schedule-standing-warning';
                } else if (assignment.isStanding) {
                    bgClass += ' schedule-standing';
                }

                const warningTitle = assignment.consecutiveStanding > 1 ?
                    ` (واقف ${assignment.consecutiveStanding} فترات متتالية!)` : '';

                const standingBadge = assignment.consecutiveStanding > 1 ?
                    ` <span class="standing-badge">${assignment.consecutiveStanding}ف</span>` : '';

                return `<td><div class="${bgClass}" style="padding: 8px; border-radius: 4px;" title="${assignment.child.name}${warningTitle}">${assignment.child.name}${standingBadge}</div></td>`;
            } else {
                return `<td><div class="schedule-empty">لا يوجد</div></td>`;
            }
        }).join('');

        tableHTML += `
            <tr>
                <td style="font-weight: 600; color: var(--text-muted); font-size: 12px;">${rowIndex + 1}</td>
                <td class="schedule-time">${entry.time}</td>
                ${cellsHTML}
            </tr>
        `;
    });

    tableHTML += `
                </tbody>
            </table>
        </div>
        <script>
            (function() {
                var wrapper = document.querySelector('.schedule-scroll-wrapper');
                var hint = document.getElementById('scrollHint');
                if (wrapper && hint) {
                    wrapper.addEventListener('scroll', function() {
                        if (this.scrollLeft > 20) {
                            hint.style.opacity = '0';
                            hint.style.pointerEvents = 'none';
                        } else {
                            hint.style.opacity = '1';
                        }
                    });
                    if (wrapper.scrollWidth <= wrapper.clientWidth + 10) {
                        hint.style.display = 'none';
                    }
                }
            })();
        </script>
        <div class="schedule-legend">
            <div class="schedule-legend-item">
                <div class="schedule-legend-color base">ب</div>
                <span>بنات (جلوس)</span>
            </div>
            <div class="schedule-legend-item">
                <div class="schedule-legend-color post">و</div>
                <span>أولاد (جلوس)</span>
            </div>
            <div class="schedule-legend-item">
                <div class="schedule-legend-color standing">وقف</div>
                <span>شخص واقف</span>
            </div>
            <div class="schedule-legend-item">
                <div class="schedule-legend-color standing-warning">⚠</div>
                <span>وقف متتالي (ساعتين أو أكتر)</span>
            </div>
        </div>
    `;

    container.innerHTML = summaryHTML + tableHTML;
}


// ===== تبويبات اللوحة الجانبية =====
function switchTab(tabName) {
    const panel = document.getElementById('sidePanel');

    panel.querySelectorAll('.panel-tab').forEach(t => t.classList.remove('active'));
    panel.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    panel.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    const contentId = 'tab' + tabName.charAt(0).toUpperCase() + tabName.slice(1);
    const el = document.getElementById(contentId);
    if (el) el.classList.add('active');
}

function toggleWaitingList() {
    const el = document.getElementById('waitingCollapsed');
    if (el) el.classList.toggle('show');
}

window.switchTab = switchTab;
window.toggleWaitingList = toggleWaitingList;

/**
 * بدء التطبيق عند تحميل الصفحة
 */
document.addEventListener('DOMContentLoaded', initApp);

/**
 * العداد التنازلي
 */
let countdownInterval = null;
let autoCheckInterval = null;
let lastSwappedMinuteOfCycle = -1;

function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);
    if (autoCheckInterval) clearInterval(autoCheckInterval);
    lastSwappedMinuteOfCycle = -1;

    function updateCountdown() {
        const now = new Date();
        const cairoTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
        const currentHour = cairoTime.getHours();
        const currentMinute = cairoTime.getMinutes();
        const currentSecond = cairoTime.getSeconds();

        const settings = storage.getSettings();
        const scheduleDuration = settings.scheduleDuration || 120;
        const scheduleStart = settings.scheduleStart || 0;

        const currentMinuteOfDay = currentHour * 60 + currentMinute;
        const startMinuteOfDay = scheduleStart * 60;
        const minutesSinceStart = currentMinuteOfDay - startMinuteOfDay;
        const minutesInCurrentInterval = minutesSinceStart >= 0
            ? minutesSinceStart % scheduleDuration
            : scheduleDuration - (Math.abs(minutesSinceStart) % scheduleDuration);

        let remainingSeconds = (scheduleDuration - minutesInCurrentInterval) * 60 - currentSecond;
        if (remainingSeconds < 0) remainingSeconds = 0;
        if (remainingSeconds > scheduleDuration * 60) remainingSeconds = scheduleDuration * 60;

        if (minutesInCurrentInterval === 0 && currentSecond < 5 && lastSwappedMinuteOfCycle !== currentMinuteOfDay) {
            lastSwappedMinuteOfCycle = currentMinuteOfDay;
            toggleAll();
        }

        const nextSwapMinutes = scheduleDuration - minutesInCurrentInterval;
        const nextSwapTotalMinutes = currentMinuteOfDay + nextSwapMinutes;
        const nextSwapHour24 = Math.floor(nextSwapTotalMinutes / 60) % 24;
        const nextSwapMinute = nextSwapTotalMinutes % 60;
        const period = nextSwapHour24 >= 12 ? 'PM' : 'AM';
        const nextSwapHour12 = nextSwapHour24 === 0 ? 12 : (nextSwapHour24 > 12 ? nextSwapHour24 - 12 : nextSwapHour24);
        const nextSwapTimeStr = `${nextSwapHour12}:${nextSwapMinute.toString().padStart(2, '0')} ${period}`;

        const minutes = Math.floor(remainingSeconds / 60);
        const seconds = remainingSeconds % 60;
        const countdownStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        const countdownTimeEl = document.getElementById('countdownTime');
        const nextSwapTimeEl = document.getElementById('nextSwapTime');
        const countdownTimerEl = document.getElementById('countdownTimer');

        if (countdownTimeEl) countdownTimeEl.textContent = countdownStr;
        if (nextSwapTimeEl) nextSwapTimeEl.textContent = nextSwapTimeStr;

        if (countdownTimerEl) {
            countdownTimerEl.classList.remove('warning', 'danger');
            if (remainingSeconds <= 30) {
                countdownTimerEl.classList.add('danger');
            } else if (remainingSeconds <= 60) {
                countdownTimerEl.classList.add('warning');
            }
        }
    }

    updateCountdown();
    countdownInterval = setInterval(updateCountdown, 1000);

    if (autoCheckInterval) clearInterval(autoCheckInterval);
    autoCheckInterval = setInterval(() => {
        autoTimeCheck();
    }, 15 * 60 * 1000);
}

document.addEventListener('DOMContentLoaded', startCountdown);

/**
 * تهيئة Dark Mode
 */
function initDarkMode() {
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');

    // تحميل الوضع المحفوظ
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    // تبديل الوضع
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);

        ui.showNotification(
            newTheme === 'dark' ? 'تم تفعيل الوضع الليلي 🌙' : 'تم تفعيل الوضع النهاري ☀️',
            'success'
        );
    });

    function updateThemeIcon(theme) {
        if (theme === 'dark') {
            // أيقونة شمس مضيئة (للوضع النهاري)
            themeIcon.innerHTML = '<circle cx="12" cy="12" r="5" fill="currentColor"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
        } else {
            // أيقونة قمر (للوضع الليلي)
            themeIcon.innerHTML = '<path fill="currentColor" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
        }
    }
}

// تشغيل Dark Mode
document.addEventListener('DOMContentLoaded', initDarkMode);

/**
 * حفظ البيانات قبل إغلاق الصفحة
 */
window.addEventListener('beforeunload', () => {
    storage.saveData();
});

// ===== نظام المناوبات =====

/**
 * فحص تلقائي للمناوبات - كل دقيقة
 */
function checkShiftRotation() {
    const now = new Date();
    const cairoTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const currentHour = cairoTime.getHours();

    const shifts = storage.getShifts();

    Object.values(shifts).forEach(shift => {
        if (currentHour === shift.endTime) {
            // وقت انتهاء المناوبة
            attemptShiftRotation(shift.id);
        }
    });
}

/**
 * محاولة تدوير المناوبة
 */
function attemptShiftRotation(shiftId) {
    const currentShift = storage.getShift(shiftId);
    if (!currentShift) return;

    // الحصول على المناوبة التالية
    const shiftOrder = ['morning', 'evening', 'night'];
    const currentIndex = shiftOrder.indexOf(shiftId);
    const nextShiftId = shiftOrder[(currentIndex + 1) % 3];
    const nextShift = storage.getShift(nextShiftId);

    if (!nextShift) return;

    // التحقق من أن جميع أعضاء المناوبة التالية جاهزون
    const nextMembers = storage.getShiftMembers(nextShiftId);
    const allReady = nextMembers.every(m =>
        !m.currentMarkerId &&  // ليس في مكان
        m.breakRemaining > 0   // له رصيد استراحة
    );

    if (!allReady || nextMembers.length === 0) {
        ui.showNotification(
            `⚠️ المناوبة التالية (${nextShift.name}) ليست جاهزة بالكامل`,
            'warning'
        );
        return;
    }

    // تنفيذ التدوير
    executeShiftRotation(currentShift, nextShift);
}

/**
 * تنفيذ تدوير المناوبة
 */
function executeShiftRotation(currentShift, nextShift) {
    const currentMembers = storage.getShiftMembers(currentShift.id);
    const activeMembers = currentMembers.filter(m => m.currentMarkerId);
    const nextMembers = storage.getShiftMembers(nextShift.id);

    const moves = [];
    const usedReplacements = new Set();

    activeMembers.forEach(member => {
        if (!member.currentMarkerId) return;

        const marker = storage.getMarker(member.currentMarkerId);
        if (!marker) return;

        // البحث عن بديل من المناوبة التالية
        const replacement = nextMembers.find(r => {
            if (usedReplacements.has(r.id)) return false;
            if (r.currentMarkerId) return false;
            if (r.breakRemaining <= 0) return false;
            if (r.currentBreakId) return false;

            // التحقق من توافق الجنس
            if (marker.type === 'girls' && r.gender !== 'girl') return false;
            if (marker.type === 'boys' && r.gender !== 'boy') return false;

            return true;
        });

        if (replacement) {
            usedReplacements.add(replacement.id);
            moves.push({
                outgoingMemberId: member.id,
                incomingMemberId: replacement.id,
                markerId: marker.id
            });
        }
    });

    if (moves.length > 0) {
        executeRotationMoves(moves);
        ui.showNotification(
            `✅ تم تدوير المناوبة: ${moves.length} شخص من ${currentShift.name} إلى ${nextShift.name}`,
            'success'
        );
    }
}

/**
 * تنفيذ حركات التدوير
 */
function executeRotationMoves(moves) {
    const now = Date.now();

    moves.forEach(move => {
        // إزالة الشخص الخارج
        storage.updateChild(move.outgoingMemberId, {
            currentMarkerId: null,
            placedAt: null,
            standingMinutes: 0
        });

        // وضع الشخص الجديد
        const marker = storage.getMarker(move.markerId);
        storage.updateChild(move.incomingMemberId, {
            currentMarkerId: move.markerId,
            placedAt: now,
            state: marker.positionType === 'standing' ? 'standing' : 'sitting'
        });

        storage.updateMarker(move.markerId, {
            childId: move.incomingMemberId
        });
    });

    storage.saveData();
    renderAll();
}

/**
 * معالجة إضافة مناوبة جديدة
 */
function handleAddShift(e) {
    e.preventDefault();

    const name = document.getElementById('shiftName').value.trim();
    const startHour = parseInt(document.getElementById('shiftStartHour').value);
    const endHour = parseInt(document.getElementById('shiftEndHour').value);

    if (!name || isNaN(startHour) || isNaN(endHour)) {
        ui.showNotification('يرجى ملء جميع الحقول', 'error');
        return;
    }

    // توليد معرف فريد
    const shiftId = 'shift_' + Date.now();

    // إضافة المناوبة
    storage.data.shifts[shiftId] = {
        id: shiftId,
        name: name,
        startTime: startHour,
        endTime: endHour,
        memberIds: []
    };

    storage.saveData();
    closeModal('addShiftModal');
    document.getElementById('addShiftForm').reset();

    ui.showNotification(`تم إضافة مناوبة "${name}"`, 'success');
    ui.renderShiftsManagement();
    renderAll();
}

/**
 * حذف مناوبة
 */
function deleteShift(shiftId) {
    if (!storage.data.shifts[shiftId]) return;

    // لا يمكن حذف المناوبات الافتراضية
    if (['morning', 'evening', 'night'].includes(shiftId)) {
        ui.showNotification('لا يمكن حذف المناوبات الافتراضية', 'error');
        return;
    }

    // إزالة الأعضاء من المناوبة
    const shift = storage.data.shifts[shiftId];
    shift.memberIds.forEach(memberId => {
        const child = storage.getChild(memberId);
        if (child) {
            child.shiftId = null;
        }
    });

    delete storage.data.shifts[shiftId];
    storage.saveData();

    ui.showNotification('تم حذف المناوبة', 'success');
    ui.renderShiftsManagement();
    renderAll();
}

// ===== نظام إنشاء شخص من المناوبة =====

/**
 * فتح نافذة إضافة شخص جديد من تبويب المناوبات
 */
function openChildModalForShift() {
    ui.openChildModal();
}

// ===== نظام الجاهز - تبديل أعضاء المناوبة =====

/**
 * تحديد عضو في المناوبة كجاهز للتبديل
 * المنطق:
 * 1. لو في حد خلص شيفتو لسه على الخريطة → نشيله ونحط الشخص ده مكانه
 * 2. لو مفيش حد خلص → نشيل الشخص من الخريطة ونحطه في الانتظار
 * 3. لو في أعضاء تانيين في نفس المناوبة مش على الخريطة → ممكن ينزلوا
 */
function markShiftMemberReady(shiftId, childId) {
    const shift = storage.getShift(shiftId);
    if (!shift) return;

    const child = storage.getChild(childId);
    if (!child) return;

    // فحص إذا الشيفت خلص
    const now = new Date();
    const cairoTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
    const currentHour = cairoTime.getHours();
    const isShiftFinished = child.shiftEnd && currentHour >= child.shiftEnd;

    // أولاً: نشوف لو في حد خلص شيفتو لسه على الخريطة
    const finishedChildren = storage.getFinishedShiftChildren();
    const finishedOnMap = finishedChildren.filter(c => c.id !== childId && c.currentMarkerId);

    if (finishedOnMap.length > 0) {
        // في حد خلص شيفتو لسه على الخريطة - نحط الشخص ده مكانه
        const finishedChild = finishedOnMap[0];
        const markerId = finishedChild.currentMarkerId;
        const marker = storage.getMarker(markerId);

        if (marker) {
            // نشيل الشخص المنتهي
            finishedChild.currentMarkerId = null;
            finishedChild.placedAt = null;
            finishedChild.state = null;
            finishedChild.shiftStatus = 'done';

            // نحط الشخص الجديد مكانه
            child.currentMarkerId = markerId;
            child.placedAt = Date.now();
            child.state = marker.positionType === 'standing' ? 'standing' : 'sitting';
            child.shiftStatus = 'active';
            marker.childId = child.id;

            storage.saveData();
            ui.showNotification(`✅ ${child.name} بدل ${finishedChild.name} (خلص شيفتو) 🔄`, 'success');
            renderAll();
            ui.renderShiftsManagement();
            return;
        }
    }

    // ثانياً: لو الشخص نفسه شيفتو خلص
    if (isShiftFinished) {
        if (child.currentMarkerId) {
            const marker = storage.getMarker(child.currentMarkerId);
            if (marker) marker.childId = null;
        }
        child.currentMarkerId = null;
        child.placedAt = null;
        child.state = null;
        child.shiftStatus = 'done';

        storage.saveData();
        ui.showNotification(`⏰ ${child.name} خلص شيفتو`, 'warning');
        renderAll();
        ui.renderShiftsManagement();
        return;
    }

    // ثالثاً: الشيفت لسه شغال - نشيله من الخريطة ونبحث عن بديل
    if (child.currentMarkerId) {
        const oldMarker = storage.getMarker(child.currentMarkerId);
        if (oldMarker) oldMarker.childId = null;
        child.currentMarkerId = null;
        child.placedAt = null;
        child.state = null;
    }
    child.shiftStatus = 'ready';

    // نبحث عن شخص من نفس المناوبة ينزل
    const replacement = findReplacementForShift(shiftId, childId);

    if (replacement) {
        const allMarkers = storage.getMarkers();
        const emptyMarker = allMarkers.find(m => !m.childId && (
            m.type === 'mixed' ||
            (m.type === 'girls' && replacement.gender === 'girl') ||
            (m.type === 'boys' && replacement.gender === 'boy')
        ));

        if (emptyMarker) {
            replacement.currentMarkerId = emptyMarker.id;
            replacement.placedAt = Date.now();
            replacement.state = emptyMarker.positionType === 'standing' ? 'standing' : 'sitting';
            replacement.shiftStatus = 'active';
            emptyMarker.childId = replacement.id;

            storage.saveData();
            ui.showNotification(`✅ ${replacement.name} نزل بدل ${child.name} 🔄`, 'success');
        } else {
            storage.saveData();
            ui.showNotification(`${replacement.name} جاهز بس مفيش أماكن فاضية`, 'warning');
        }
    } else {
        storage.saveData();
        ui.showNotification(`${child.name} جاهز في الانتظار - مفيش بديل`, 'info');
    }

    renderAll();
    ui.renderShiftsManagement();
}

/**
 * البحث عن شخص بديل في مناوبة محددة
 */
function findReplacementForShift(shiftId, excludeChildId) {
    const shift = storage.getShift(shiftId);
    if (!shift) return null;

    // الأولوية: أشخاص في نفس المناوبة مش على الخريطة
    const shiftMembers = shift.memberIds
        .map(id => storage.getChild(id))
        .filter(c => c && c.id !== excludeChildId && !c.currentMarkerId);

    if (shiftMembers.length > 0) {
        return shiftMembers[0];
    }

    // لو مفيش حد في المناوبة، نبحث عن أي شخص جاهز
    const readyChildren = storage.getReadyChildren();
    if (readyChildren.length > 0) {
        return readyChildren[0];
    }

    return null;
}

// ===== نظام الاستراحات =====

/**
 * طلب استراحة
 */
function handleBreakRequest(child) {
    // التحقق من إمكانية الاستراحة
    const canBreak = breakScheduler.canGoOnBreak(child.id);

    if (!canBreak.allowed) {
        ui.showNotification(`❌ ${canBreak.reason}`, 'error');
        return;
    }

    // فتح نافذة اختيار مدة الاستراحة
    ui.openBreakDurationModal(child, (duration) => {
        // إنشاء طلب استراحة
        const requestId = storage.requestBreak(child.id, duration);

        if (requestId) {
            ui.showNotification(`تم إرسال طلب الاستراحة (${duration} دقيقة)`, 'success');

            // إظهار في لوحة الطلبات
            renderBreakRequests();
        }
    });
}

/**
 * قبول طلب استراحة
 */
function approveBreakRequest(requestId) {
    const request = storage.data.breakRequests.find(r => r.id === requestId);
    if (!request) return;

    const child = storage.getChild(request.childId);
    const marker = storage.getMarker(request.markerId);

    // التحقق إذا كان المكان break-able
    if (marker && marker.allowBreak) {
        // إزالة الشخص بدون استبدال
        storage.updateChild(request.childId, {
            currentMarkerId: null,
            currentBreakId: requestId,
            breakStart: Date.now(),
            breakDuration: request.duration
        });
        storage.updateMarker(request.markerId, { childId: null });
    } else {
        // البحث عن بديل
        const replacement = breakScheduler.findReplacement(child);

        if (!replacement) {
            ui.showNotification(`لا يوجد بديل متاح لـ ${child.name}`, 'error');
            return;
        }

        // استبدال الشخص
        storage.replacePersonOnBreak(request.childId, replacement.id);

        // تسجيل بداية الاستراحة
        storage.approveBreakRequest(requestId);
    }

    ui.showNotification(`✅ ${child.name} ذهب لاستراحة (${request.duration} دقيقة)`, 'success');

    renderBreakRequests();
    renderAll();
}

/**
 * رفض طلب استراحة
 */
function rejectBreakRequest(requestId) {
    storage.rejectBreakRequest(requestId);
    ui.showNotification(`تم رفض طلب الاستراحة`, 'info');
    renderBreakRequests();
}

/**
 * فحص انتهاء الاستراحات
 */
function checkBreakExpiry() {
    const peopleOnBreak = storage.getPeopleOnBreak();
    const now = Date.now();

    peopleOnBreak.forEach(child => {
        const elapsed = now - child.breakStart;
        const durationMs = child.breakDuration * 60 * 1000;

        if (elapsed >= durationMs) {
            // انتهت الاستراحة - إشعار صوتي
            playBreakEndSound();

            storage.endBreak(child.id);

            ui.showNotification(`⏰ انتهت استراحة ${child.name}`, 'info');

            renderAll();
        }
    });
}

/**
 * صوت انتهاء الاستراحة
 */
function playBreakEndSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.value = 600;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.3);

        setTimeout(() => {
            const o2 = audioCtx.createOscillator();
            const g2 = audioCtx.createGain();
            o2.connect(g2);
            g2.connect(audioCtx.destination);
            o2.frequency.value = 800;
            o2.type = 'sine';
            g2.gain.setValueAtTime(0.3, audioCtx.currentTime);
            o2.start(audioCtx.currentTime);
            o2.stop(audioCtx.currentTime + 0.3);
        }, 400);
    } catch(e) {}
}

/**
 * رسم قائمة طلبات الاستراحة
 */
function renderBreakRequests() {
    const requests = storage.getPendingBreakRequests();
    const container = document.getElementById('breakRequestsList');
    const badge = document.getElementById('pendingBreaksCount');

    if (badge) badge.textContent = requests.length;

    if (!container) return;

    if (requests.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 12px;">لا توجد طلبات معلقة</div>';
        return;
    }

    container.innerHTML = requests.map(request => {
        const child = storage.getChild(request.childId);
        if (!child) return '';

        return `
            <div class="break-request-item">
                <div class="people-checkbox-icon ${child.gender}" style="width: 24px; height: 24px;">
                    ${child.gender === 'girl' ? '👧' : '👦'}
                </div>
                <div>
                    <strong>${child.name}</strong>
                    <small style="color: var(--text-muted);">(${request.duration} دقيقة)</small>
                </div>
                <div class="break-request-actions">
                    <button class="btn-approve-break" onclick="approveBreakRequest('${request.id}')">✓</button>
                    <button class="btn-reject-break" onclick="rejectBreakRequest('${request.id}')">✕</button>
                </div>
            </div>
        `;
    }).join('');
}

// ===== تشغيل الفحص التلقائي =====

// فحص المناوبات كل دقيقة
setInterval(checkShiftRotation, 60000);

// فحص انتهاء الاستراحات كل دقيقة
setInterval(checkBreakExpiry, 60000);

// تصدير الدوال للاستخدام العام
window.approveBreakRequest = approveBreakRequest;
window.rejectBreakRequest = rejectBreakRequest;
window.deleteShift = deleteShift;
window.openChildModalForShift = openChildModalForShift;
window.markShiftMemberReady = markShiftMemberReady;
