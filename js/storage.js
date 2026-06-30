/**
 * مدير التخزين - localStorage
 * يحفظ ويحمل البيانات من المتصفح
 */

class StorageManager {
    constructor() {
        this.STORAGE_KEY = 'kidz_seating_system';
        this.TEMPLATES_KEY = 'kidz_templates';
        this.PEOPLE_TEMPLATES_KEY = 'kidz_people_templates';
        this.data = {
            markers: [],
            children: [],
            settings: {
                scheduleStart: 0,
                scheduleDuration: 120
            },
            shiftManagers: {
                morning: '',
                evening: '',
                night: ''
            },
            notes: '',

            // ===== جديد: نظام المناوبات =====
            shifts: {
                morning: {
                    id: 'morning',
                    name: 'الصباحي',
                    startTime: 8,        // 8:00 ص
                    endTime: 14,         // 2:00 م
                    memberIds: []        // معرفات الأعضاء
                },
                evening: {
                    id: 'evening',
                    name: 'المسائي',
                    startTime: 14,
                    endTime: 22,
                    memberIds: []
                },
                night: {
                    id: 'night',
                    name: 'الليلي',
                    startTime: 22,
                    endTime: 8,
                    memberIds: []
                }
            },

            // ===== جديد: طلبات الاستراحة =====
            breakRequests: []  // {id, childId, requestedAt, duration, status, markerId}
        };
        this.templates = [];
        this.peopleTemplates = [];
    }

    /**
     * تحميل جميع البيانات
     */
    loadData() {
        try {
            const saved = localStorage.getItem(this.STORAGE_KEY);
            if (saved) {
                this.data = JSON.parse(saved);

                // التأكد من وجود الإعدادات
                if (!this.data.settings) {
                    this.data.settings = {
                        scheduleStart: 0,
                        scheduleDuration: 120
                    };
                }

                // التأكد من وجود scheduleStart
                if (this.data.settings.scheduleStart === undefined || this.data.settings.scheduleStart === null) {
                    this.data.settings.scheduleStart = 0;
                }

                // التأكد من وجود scheduleDuration
                if (!this.data.settings.scheduleDuration) {
                    this.data.settings.scheduleDuration = 60;
                }

                // التأكد من وجود مسؤولي المناوبات
                if (!this.data.shiftManagers) {
                    this.data.shiftManagers = {
                        morning: '',
                        evening: '',
                        night: ''
                    };
                }

                // التأكد من وجود الملاحظات
                if (this.data.notes === undefined || this.data.notes === null) {
                    this.data.notes = '';
                }

                // ترقية البيانات القديمة - حذف locationType القديم
                if (this.data.markers && this.data.markers.length > 0) {
                    let needsSave = false;
                    this.data.markers.forEach(marker => {
                        // حذف locationType القديم إذا وجد
                        if (marker.locationType !== undefined) {
                            delete marker.locationType;
                            needsSave = true;
                        }
                    });

                    // تحديث حالة جميع الأطفال حسب أماكنهم الحالية
                    if (this.data.children && this.data.children.length > 0) {
                        this.data.children.forEach(child => {
                            if (child.currentMarkerId) {
                                const marker = this.data.markers.find(m => m.id === child.currentMarkerId);
                                if (marker) {
                                    const correctState = marker.positionType === 'standing' ? 'standing' : 'sitting';
                                    if (child.state !== correctState) {
                                        child.state = correctState;
                                        needsSave = true;
                                    }
                                }
                            }
                        });
                    }

                    if (needsSave) {
                        this.saveData();
                    }
                }

                // ===== ترقية البيانات القديمة للمناوبات =====
                if (this.data.children && this.data.children.length > 0) {
                    let needsSave = false;

                    this.data.children.forEach(child => {
                        // إضافة حقول الاستراحة الجديدة
                        if (child.breakAllowance === undefined) {
                            child.breakAllowance = 60;
                            child.breakRemaining = 60;
                            child.breakUsed = 0;
                            child.breakHistory = [];
                            child.standingMinutes = 0;
                            needsSave = true;
                        }

                        // تحويل المناوبات القديمة (shiftStart/shiftEnd → shiftId)
                        if (child.shiftStart !== undefined && child.shiftId === undefined) {
                            const shiftId = this.determineShiftFromHours(child.shiftStart);
                            child.shiftId = shiftId;

                            // مسح الحقول القديمة
                            delete child.shiftStart;
                            delete child.shiftEnd;
                            delete child.shiftStatus;

                            needsSave = true;
                        }
                    });

                    if (needsSave) {
                        this.saveData();
                    }
                }

                // ===== تهيئة المناوبات =====
                if (!this.data.shifts) {
                    this.initializeDefaultShifts();
                }

                // ===== تهيئة طلبات الاستراحة =====
                if (!this.data.breakRequests) {
                    this.data.breakRequests = [];
                }

                // ===== إضافة حقول الأماكن الجديدة =====
                if (this.data.markers && this.data.markers.length > 0) {
                    let needsSave = false;
                    this.data.markers.forEach(marker => {
                        if (marker.allowBreak === undefined) {
                            marker.allowBreak = false;
                            needsSave = true;
                        }
                    });

                    if (needsSave) {
                        this.saveData();
                    }
                }

                return true;
            }
        } catch (error) {
            console.error('خطأ في تحميل البيانات:', error);
        }
        return false;
    }

    /**
     * حفظ جميع البيانات
     */
    saveData() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
            return true;
        } catch (error) {
            console.error('خطأ في حفظ البيانات:', error);
            alert('فشل حفظ البيانات. قد تكون الذاكرة ممتلئة.');
            return false;
        }
    }

    /**
     * الحصول على جميع النقاط
     */
    getMarkers() {
        return this.data.markers || [];
    }

    /**
     * الحصول على نقطة واحدة
     */
    getMarker(id) {
        return this.data.markers.find(m => m.id === id);
    }

    /**
     * إضافة نقطة جديدة
     */
    addMarker(marker) {
        this.data.markers.push(marker);
        return this.saveData();
    }

    /**
     * تحديث نقطة
     */
    updateMarker(id, updates) {
        const index = this.data.markers.findIndex(m => m.id === id);
        if (index !== -1) {
            this.data.markers[index] = { ...this.data.markers[index], ...updates };
            return this.saveData();
        }
        return false;
    }

    /**
     * حذف نقطة
     */
    deleteMarker(id) {
        // التأكد من عدم وجود طفل في المكان
        const marker = this.getMarker(id);
        if (marker && marker.childId) {
            // إزالة المكان من الطفل
            const child = this.getChild(marker.childId);
            if (child) {
                child.currentMarkerId = null;
            }
        }

        this.data.markers = this.data.markers.filter(m => m.id !== id);
        return this.saveData();
    }

    /**
     * الحصول على جميع الأطفال
     */
    getChildren() {
        return this.data.children || [];
    }

    /**
     * الحصول على طفل واحد
     */
    getChild(id) {
        return this.data.children.find(c => c.id === id);
    }

    /**
     * إضافة طفل جديد
     */
    addChild(child) {
        this.data.children.push(child);
        return this.saveData();
    }

    /**
     * تحديث طفل
     */
    updateChild(id, updates) {
        const index = this.data.children.findIndex(c => c.id === id);
        if (index !== -1) {
            this.data.children[index] = { ...this.data.children[index], ...updates };

            // تحديث المكان المرتبط
            if (updates.currentMarkerId !== undefined) {
                this.updateMarkerForChild(id, updates.currentMarkerId);
            }

            return this.saveData();
        }
        return false;
    }

    /**
     * حذف طفل
     */
    deleteChild(id) {
        // إزالة الطفل من المكان
        const child = this.getChild(id);
        if (child && child.currentMarkerId) {
            const marker = this.getMarker(child.currentMarkerId);
            if (marker) {
                marker.childId = null;
            }
        }

        this.data.children = this.data.children.filter(c => c.id !== id);
        return this.saveData();
    }

    /**
     * تحديث المكان المرتبط بالطفل
     */
    updateMarkerForChild(childId, markerId) {
        // إزالة الطفل من المكان القديم وحفظ التغييرات
        this.data.markers.forEach(marker => {
            if (marker.childId === childId) {
                marker.childId = null;
            }
        });

        // إضافة الطفل للمكان الجديد
        if (markerId) {
            const marker = this.getMarker(markerId);
            if (marker) {
                marker.childId = childId;
                // تحديث وقت التعيين
                const child = this.getChild(childId);
                if (child) {
                    child.placedAt = Date.now();
                }
            }
        }

        // حفظ جميع التغييرات
        this.saveData();
    }

    /**
     * الحصول على الإعدادات
     */
    getSettings() {
        return this.data.settings;
    }

    /**
     * تحديث الإعدادات
     */
    updateSettings(newSettings) {
        this.data.settings = { ...this.data.settings, ...newSettings };
        return this.saveData();
    }

    /**
     * الحصول على مسؤولي المناوبات
     */
    getShiftManagers() {
        return this.data.shiftManagers || { morning: '', evening: '', night: '' };
    }

    /**
     * تحديث مسؤولي المناوبات
     */
    updateShiftManagers(managers) {
        this.data.shiftManagers = { ...this.data.shiftManagers, ...managers };
        return this.saveData();
    }

    /**
     * الحصول على الملاحظات
     */
    getNotes() {
        return this.data.notes || '';
    }

    /**
     * تحديث الملاحظات
     */
    updateNotes(notes) {
        this.data.notes = notes;
        return this.saveData();
    }

    /**
     * تحميل القوالب
     */
    loadTemplates() {
        try {
            const saved = localStorage.getItem(this.TEMPLATES_KEY);
            if (saved) {
                this.templates = JSON.parse(saved);
            }
        } catch (error) {
            console.error('خطأ في تحميل القوالب:', error);
            this.templates = [];
        }
        return this.templates;
    }

    /**
     * حفظ القوالب
     */
    saveTemplates() {
        try {
            localStorage.setItem(this.TEMPLATES_KEY, JSON.stringify(this.templates));
            return true;
        } catch (error) {
            console.error('خطأ في حفظ القوالب:', error);
            return false;
        }
    }

    /**
     * الحصول على جميع القوالب
     */
    getTemplates() {
        if (this.templates.length === 0) {
            this.loadTemplates();
        }
        return this.templates;
    }

    /**
     * حفظ قالب جديد
     */
    saveTemplate(name) {
        const markers = this.getMarkers();
        if (markers.length === 0) {
            return false;
        }

        const template = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2),
            name: name,
            markers: markers.map(m => ({
                name: m.name,
                x: m.x,
                y: m.y,
                type: m.type,
                positionType: m.positionType
            })),
            createdAt: Date.now()
        };

        this.templates.push(template);
        this.saveTemplates();
        return template;
    }

    /**
     * حذف قالب
     */
    deleteTemplate(templateId) {
        this.templates = this.templates.filter(t => t.id !== templateId);
        return this.saveTemplates();
    }

    /**
     * تحميل قالب (استعادة الأماكن)
     */
    loadTemplate(templateId) {
        const template = this.templates.find(t => t.id === templateId);
        if (!template) {
            return false;
        }

        // حفظ الأماكن القديمة
        const oldMarkers = this.getMarkers();
        const oldChildren = this.getChildren();

        // حفظ روابط الأطفال بالأماكن القديمة
        const childMarkerLinks = {};
        oldMarkers.forEach(marker => {
            if (marker.childId) {
                childMarkerLinks[marker.childId] = marker.id;
            }
        });

        // مسح الأماكن القديمة
        this.data.markers = [];

        // إضافة الأماكن من القالب
        const newMarkers = [];
        template.markers.forEach(m => {
            const newMarker = {
                id: generateId(),
                name: m.name,
                x: m.x,
                y: m.y,
                type: m.type,
                positionType: m.positionType,
                childId: null
            };
            this.data.markers.push(newMarker);
            newMarkers.push(newMarker);
        });

        this.saveData();
        return { template, newMarkers, childMarkerLinks };
    }

    // ===== قوالب الأشخاص =====

    /**
     * تحميل قوالب الأشخاص
     */
    loadPeopleTemplates() {
        try {
            const saved = localStorage.getItem(this.PEOPLE_TEMPLATES_KEY);
            if (saved) {
                this.peopleTemplates = JSON.parse(saved);
            }
        } catch (error) {
            console.error('خطأ في تحميل قوالب الأشخاص:', error);
            this.peopleTemplates = [];
        }
        return this.peopleTemplates;
    }

    /**
     * حفظ قوالب الأشخاص
     */
    savePeopleTemplates() {
        try {
            localStorage.setItem(this.PEOPLE_TEMPLATES_KEY, JSON.stringify(this.peopleTemplates));
            return true;
        } catch (error) {
            console.error('خطأ في حفظ قوالب الأشخاص:', error);
            return false;
        }
    }

    /**
     * الحصول على جميع قوالب الأشخاص
     */
    getPeopleTemplates() {
        if (this.peopleTemplates.length === 0) {
            this.loadPeopleTemplates();
        }
        return this.peopleTemplates;
    }

    /**
     * حفظ قالب أشخاص جديد
     */
    savePeopleTemplate(name, selectedIds = null) {
        const children = this.getChildren();
        if (children.length === 0) {
            return false;
        }

        // إذا تم تحديد أشخاص محددين
        let peopleToSave;
        if (selectedIds && selectedIds.length > 0) {
            peopleToSave = children
                .filter(c => selectedIds.includes(c.id))
                .map(c => ({
                    name: c.name,
                    gender: c.gender,
                    photo: c.photo,
                    photoType: c.photoType
                }));
        } else {
            // حفظ جميع الأشخاص
            peopleToSave = children.map(c => ({
                name: c.name,
                gender: c.gender,
                photo: c.photo,
                photoType: c.photoType
            }));
        }

        if (peopleToSave.length === 0) {
            return false;
        }

        const template = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2),
            name: name,
            people: peopleToSave,
            createdAt: Date.now()
        };

        this.peopleTemplates.push(template);
        this.savePeopleTemplates();
        return template;
    }

    /**
     * حذف قالب أشخاص
     */
    deletePeopleTemplate(templateId) {
        this.peopleTemplates = this.peopleTemplates.filter(t => t.id !== templateId);
        return this.savePeopleTemplates();
    }

    /**
     * تحميل قالب أشخاص (إضافة شخص واحد)
     */
    loadPersonFromTemplate(templateId, personIndex) {
        const template = this.peopleTemplates.find(t => t.id === templateId);
        if (!template || !template.people[personIndex]) {
            return false;
        }

        const person = template.people[personIndex];
        const newChild = {
            id: generateId(),
            name: person.name,
            gender: person.gender,
            photo: person.photo,
            photoType: person.photoType,
            currentMarkerId: null,
            state: 'sitting',
            lastStateChange: Date.now(),
            placedAt: null
        };

        this.addChild(newChild);
        return newChild;
    }

    /**
     * تحميل جميع الأشخاص من القالب
     */
    loadAllPeopleFromTemplate(templateId) {
        const template = this.peopleTemplates.find(t => t.id === templateId);
        if (!template) {
            return false;
        }

        const addedChildren = [];
        template.people.forEach(person => {
            const newChild = {
                id: generateId(),
                name: person.name,
                gender: person.gender,
                photo: person.photo,
                photoType: person.photoType,
                currentMarkerId: null,
                state: 'sitting',
                lastStateChange: Date.now(),
                placedAt: null
            };
            this.addChild(newChild);
            addedChildren.push(newChild);
        });

        return addedChildren;
    }

    /**
     * الحصول على الأطفال حسب النوع
     */
    getChildrenByGender(gender) {
        return this.data.children.filter(c => c.gender === gender);
    }

    /**
     * الحصول على الإحصائيات
     */
    getStatistics() {
        const children = this.getChildren().filter(c => c.currentMarkerId);

        const stats = {
            total: children.length,
            sitting: children.filter(c => c.state === 'sitting').length,
            standing: children.filter(c => c.state === 'standing').length,
            girls: children.filter(c => c.gender === 'girl').length,
            boys: children.filter(c => c.gender === 'boy').length,
            sittingGirls: children.filter(c => c.gender === 'girl' && c.state === 'sitting').length,
            standingGirls: children.filter(c => c.gender === 'girl' && c.state === 'standing').length,
            sittingBoys: children.filter(c => c.gender === 'boy' && c.state === 'sitting').length,
            standingBoys: children.filter(c => c.gender === 'boy' && c.state === 'standing').length
        };

        return stats;
    }

    /**
     * الحصول على الأماكن حسب نوع الموقع (جلوس/وقوف)
     */
    getMarkersByPositionType(positionType) {
        return this.data.markers.filter(m => m.positionType === positionType);
    }

    /**
     * الحصول على الأطفال في أماكن الجلوس
     */
    getChildrenInSitting() {
        const sittingMarkers = this.getMarkersByPositionType('sitting');
        const children = this.getChildren();
        return children.filter(child =>
            sittingMarkers.some(marker => marker.childId === child.id)
        );
    }

    /**
     * الحصول على الأطفال في أماكن الوقوف
     */
    getChildrenInStanding() {
        const standingMarkers = this.getMarkersByPositionType('standing');
        const children = this.getChildren();
        return children.filter(child =>
            standingMarkers.some(marker => marker.childId === child.id)
        );
    }

    /**
     * مسح جميع البيانات
     */
    clearAll() {
        this.data = {
            markers: [],
            children: [],
            settings: {
                scheduleStart: 0,
                scheduleDuration: 120
            },
            shiftManagers: {
                morning: '',
                evening: '',
                night: ''
            },
            notes: '',

            // ===== جديد: نظام المناوبات =====
            shifts: {
                morning: {
                    id: 'morning',
                    name: 'الصباحي',
                    startTime: 8,        // 8:00 ص
                    endTime: 14,         // 2:00 م
                    memberIds: []        // معرفات الأعضاء
                },
                evening: {
                    id: 'evening',
                    name: 'المسائي',
                    startTime: 14,
                    endTime: 22,
                    memberIds: []
                },
                night: {
                    id: 'night',
                    name: 'الليلي',
                    startTime: 22,
                    endTime: 8,
                    memberIds: []
                }
            },

            // ===== جديد: طلبات الاستراحة =====
            breakRequests: []  // {id, childId, requestedAt, duration, status, markerId}
        };
        return this.saveData();
    }

    /**
     * تصدير البيانات
     */
    exportData() {
        const dataStr = JSON.stringify(this.data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `kidz_backup_${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        URL.revokeObjectURL(url);
    }

    /**
     * استيراد البيانات
     */
    importData(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const imported = JSON.parse(e.target.result);

                    // التحقق من صحة البيانات
                    if (!imported.markers || !imported.children) {
                        throw new Error('بيانات غير صالحة');
                    }

                    this.data = imported;
                    this.saveData();
                    resolve(true);
                } catch (error) {
                    console.error('خطأ في استيراد البيانات:', error);
                    reject(error);
                }
            };

            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    }

    // ===== إدارة الشيفتات =====

    /**
     * تحديث بيانات شيفت شخص
     */
    updateChildShift(childId, shiftData) {
        const child = this.getChild(childId);
        if (!child) return false;

        if (shiftData.shiftStart !== undefined) child.shiftStart = shiftData.shiftStart;
        if (shiftData.shiftEnd !== undefined) child.shiftEnd = shiftData.shiftEnd;
        if (shiftData.shiftStatus !== undefined) child.shiftStatus = shiftData.shiftStatus;

        return this.saveData();
    }

    /**
     * الحصول على الأشخاص الجاهزين للاستبدال
     */
    getReadyChildren() {
        return this.data.children.filter(c =>
            c.shiftStatus === 'ready' && !c.currentMarkerId
        );
    }

    /**
     * الحصول على الأشخاص اللي شيفتهم خلصت (حسب الوقت الحالي)
     */
    getFinishedShiftChildren() {
        const now = new Date();
        const cairoTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
        const currentHour = cairoTime.getHours();

        return this.data.children.filter(c => {
            if (!c.shiftEnd || c.shiftStatus !== 'active') return false;
            if (!c.currentMarkerId) return false;
            return currentHour >= c.shiftEnd;
        });
    }

    /**
     * استبدال شخص انتهى شيفتو بجاهز
     */
    replaceChild(finishedChildId, readyChildId) {
        const finishedChild = this.getChild(finishedChildId);
        const readyChild = this.getChild(readyChildId);

        if (!finishedChild || !readyChild) return false;

        const markerId = finishedChild.currentMarkerId;
        if (!markerId) return false;

        const marker = this.getMarker(markerId);
        if (!marker) return false;

        // نزّل الشخص المنتهي
        this.updateChild(finishedChildId, {
            currentMarkerId: null,
            shiftStatus: 'done'
        });

        // رفع الجاهز للمكان
        this.updateChild(readyChildId, {
            currentMarkerId: markerId,
            placedAt: Date.now(),
            state: marker.positionType === 'standing' ? 'standing' : 'sitting',
            shiftStatus: 'active'
        });

        this.updateMarker(markerId, { childId: readyChildId });

        return true;
    }

    // ===== إدارة المناوبات =====

    /**
     * الحصول على جميع المناوبات
     */
    getShifts() {
        return this.data.shifts || {};
    }

    /**
     * الحصول على مناوبة محددة
     */
    getShift(shiftId) {
        return this.data.shifts?.[shiftId];
    }

    /**
     * إضافة عضو لمناوبة
     */
    addMemberToShift(shiftId, childId) {
        const shift = this.getShift(shiftId);
        if (!shift) return false;

        if (!shift.memberIds.includes(childId)) {
            shift.memberIds.push(childId);
        }

        // تحديث بيانات الطفل
        const child = this.getChild(childId);
        if (child) {
            child.shiftId = shiftId;
            child.breakAllowance = 60;
            child.breakRemaining = 60;
            child.breakUsed = 0;
        }

        return this.saveData();
    }

    /**
     * إزالة عضو من مناوبة
     */
    removeMemberFromShift(shiftId, childId) {
        const shift = this.getShift(shiftId);
        if (!shift) return false;

        shift.memberIds = shift.memberIds.filter(id => id !== childId);

        const child = this.getChild(childId);
        if (child) {
            child.shiftId = null;
        }

        return this.saveData();
    }

    /**
     * الحصول على أعضاء مناوبة
     */
    getShiftMembers(shiftId) {
        const shift = this.getShift(shiftId);
        if (!shift) return [];

        return shift.memberIds.map(id => this.getChild(id)).filter(c => c);
    }

    // ===== إدارة الاستراحات =====

    /**
     * طلب استراحة
     */
    requestBreak(childId, durationMinutes = 30) {
        const child = this.getChild(childId);
        if (!child || !child.currentMarkerId) return false;

        const request = {
            id: generateId(),
            childId: childId,
            requestedAt: Date.now(),
            duration: durationMinutes,
            status: 'pending', // pending/approved/rejected
            markerId: child.currentMarkerId
        };

        this.data.breakRequests.push(request);
        return this.saveData();
    }

    /**
     * قبول طلب استراحة
     */
    approveBreakRequest(requestId) {
        const request = this.data.breakRequests.find(r => r.id === requestId);
        if (!request) return false;

        request.status = 'approved';

        const child = this.getChild(request.childId);
        if (!child) return false;

        // تسجيل بداية الاستراحة
        child.currentBreakId = requestId;
        child.breakStart = Date.now();
        child.breakDuration = request.duration;

        return this.saveData();
    }

    /**
     * رفض طلب استراحة
     */
    rejectBreakRequest(requestId) {
        const request = this.data.breakRequests.find(r => r.id === requestId);
        if (!request) return false;

        request.status = 'rejected';
        return this.saveData();
    }

    /**
     * إنهاء استراحة (بعد انتهاء الوقت)
     */
    endBreak(childId) {
        const child = this.getChild(childId);
        if (!child || !child.currentBreakId) return false;

        const request = this.data.breakRequests.find(r => r.id === child.currentBreakId);
        if (!request) return false;

        // حساب المدة الفعلية
        const actualDuration = Math.floor((Date.now() - child.breakStart) / 60000);

        // تحديث رصيد الاستراحة
        child.breakUsed += actualDuration;
        child.breakRemaining = Math.max(0, child.breakAllowance - child.breakUsed);

        // إضافة للسجل
        child.breakHistory = child.breakHistory || [];
        child.breakHistory.push({
            breakId: child.currentBreakId,
            startedAt: child.breakStart,
            duration: actualDuration,
            markerId: request.markerId
        });

        // مسح بيانات الاستراحة الحالية
        child.currentBreakId = null;
        child.breakStart = null;
        child.breakDuration = null;

        return this.saveData();
    }

    /**
     * الحصول على طلبات الاستراحة المعلقة
     */
    getPendingBreakRequests() {
        return this.data.breakRequests.filter(r => r.status === 'pending');
    }

    /**
     * الحصول على الأشخاص في استراحة الآن
     */
    getPeopleOnBreak() {
        return this.data.children.filter(c => c.currentBreakId);
    }

    /**
     * استبدال شخص ذاهب لاستراحة
     */
    replacePersonOnBreak(childId, replacementChildId) {
        const child = this.getChild(childId);
        const replacement = this.getChild(replacementChildId);

        if (!child || !replacement) return false;
        if (!child.currentMarkerId) return false;

        const marker = this.getMarker(child.currentMarkerId);
        if (!marker) return false;

        // إزالة الشخص من المكان
        this.updateChild(childId, {
            currentMarkerId: null
        });

        // وضع البديل في المكان
        this.updateChild(replacementChildId, {
            currentMarkerId: marker.id,
            placedAt: Date.now(),
            state: marker.positionType === 'standing' ? 'standing' : 'sitting'
        });

        this.updateMarker(marker.id, { childId: replacementChildId });

        return true;
    }

    /**
     * تحديث إعداد "break-able" للمكان
     */
    updateMarkerBreakable(markerId, allowBreak) {
        return this.updateMarker(markerId, { allowBreak });
    }

    /**
     * تحديد المناوبة من الساعات
     */
    determineShiftFromHours(startHour) {
        // الصباحي: 8-14
        if (startHour >= 8 && startHour < 14) return 'morning';

        // المسائي: 14-22
        if (startHour >= 14 && startHour < 22) return 'evening';

        // الليلي: 22-8
        return 'night';
    }

    /**
     * تهيئة المناوبات الافتراضية
     */
    initializeDefaultShifts() {
        this.data.shifts = {
            morning: {
                id: 'morning',
                name: 'الصباحي',
                startTime: 8,
                endTime: 14,
                memberIds: []
            },
            evening: {
                id: 'evening',
                name: 'المسائي',
                startTime: 14,
                endTime: 22,
                memberIds: []
            },
            night: {
                id: 'night',
                name: 'الليلي',
                startTime: 22,
                endTime: 8,
                memberIds: []
            }
        };

        // توزيع الأعضاء الحاليين على المناوبات
        this.distributeMembersToShifts();
        this.saveData();
    }

    /**
     * توزيع الأعضاء على المناوبات
     */
    distributeMembersToShifts() {
        const children = this.getChildren();

        children.forEach(child => {
            if (child.shiftId) {
                const shift = this.data.shifts[child.shiftId];
                if (shift && !shift.memberIds.includes(child.id)) {
                    shift.memberIds.push(child.id);
                }
            }
        });
    }
}

// إنشاء نسخة واحدة
const storage = new StorageManager();

/**
 * توليد معرف فريد
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
