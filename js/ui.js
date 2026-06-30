/**
 * مدير واجهة المستخدم
 * يدير عرض النقاط والأطفال والنوافذ المنبثقة
 */

class UIManager {
    constructor() {
        this.selectedIcon = null;
        this.selectedPhotoType = 'upload';
        this.confirmCallback = null;
    }

    /**
     * تنسيق مدة الوقت
     */
    formatDuration(placedAt) {
        if (!placedAt) return '';
        const now = Date.now();
        const diff = now - placedAt;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) {
            return `${days} يوم ${hours % 24} س`;
        } else if (hours > 0) {
            return `${hours} س ${minutes % 60} د`;
        } else {
            return `${minutes} د`;
        }
    }

    /**
     * عرض جميع النقاط على الخريطة
     */
    renderMarkers(markers, children) {
        const layer = document.getElementById('markersLayer');
        layer.innerHTML = '';

        markers.forEach(marker => {
            const markerElement = this.createMarkerElement(marker, children);
            layer.appendChild(markerElement);
        });
    }

    /**
     * إنشاء عنصر نقطة واحدة
     */
    createMarkerElement(marker, children) {
        const div = document.createElement('div');
        div.className = `marker ${marker.type || 'mixed'}`;
        div.style.left = `${marker.x}%`;
        div.style.top = `${marker.y}%`;
        div.dataset.markerId = marker.id;

        // إذا كان هناك طفل في المكان
        if (marker.childId) {
            const child = children.find(c => c.id === marker.childId);
            if (child) {
                // إضافة صورة الطفل أو الأيقونة
                if (child.photoType === 'icon') {
                    // أيقونة (emoji)
                    const iconSpan = document.createElement('span');
                    iconSpan.className = 'marker-child-icon';
                    iconSpan.textContent = child.photo;
                    iconSpan.title = child.name;
                    div.appendChild(iconSpan);
                } else {
                    // صورة حقيقية
                    const img = document.createElement('img');
                    img.src = child.photo;
                    img.className = 'marker-child-photo';
                    img.alt = child.name;
                    img.title = child.name;
                    div.appendChild(img);
                }

                // إضافة حالة الجلوس/الوقوف
                const statusDiv = document.createElement('div');
                statusDiv.className = `marker-status ${child.state}`;
                statusDiv.title = child.state === 'sitting' ? 'جالس' : 'واقف';
                div.appendChild(statusDiv);

                // إضافة اللقب
                if (child.badge) {
                    const badgeDiv = document.createElement('div');
                    badgeDiv.className = 'marker-badge';
                    badgeDiv.textContent = child.badge;
                    div.appendChild(badgeDiv);
                }
            }
        } else {
            // مكان فارغ
            div.classList.add('empty');
        }

        // إضافة مؤشر نوع المكان (جلوس/وقوف)
        const positionTypeDiv = document.createElement('div');
        positionTypeDiv.className = `marker-position-type ${marker.positionType || 'sitting'}`;
        const positionText = marker.positionType === 'standing' ? 'واقف' : 'جالس';
        positionTypeDiv.textContent = positionText;
        positionTypeDiv.title = marker.positionType === 'standing' ? 'مكان وقوف' : 'مكان جلوس';
        div.appendChild(positionTypeDiv);

        // إضافة معلومات المكان (اسم المكان + اسم الشخص + المدة) في عنصر واحد
        if (marker.name || marker.childId) {
            const infoContainer = document.createElement('div');
            infoContainer.className = 'marker-info-container';

            const infoDiv = document.createElement('div');
            infoDiv.className = 'marker-info';

            // بناء النص: اسم المكان واسم الشخص والمدة معاً
            let infoText = '';
            if (marker.name) {
                infoText = marker.name;
            }

            if (marker.childId) {
                const child = children.find(c => c.id === marker.childId);
                if (child) {
                    if (infoText) {
                        infoText += ' '; // فراغ بين اسم المكان والشخص
                    }
                    const personSpan = document.createElement('span');
                    personSpan.className = 'person-name';
                    personSpan.textContent = child.name;
                    personSpan.title = `${child.gender === 'girl' ? 'بنت' : 'ولد'}: ${child.name}`;

                    // إضافة مدة الجلوس
                    const duration = this.formatDuration(child.placedAt);
                    if (duration) {
                        const durationSpan = document.createElement('span');
                        durationSpan.className = 'person-duration';
                        durationSpan.textContent = ` (${duration})`;
                        durationSpan.title = `من منذ ${duration}`;

                        if (infoText) {
                            infoDiv.textContent = infoText;
                            infoDiv.appendChild(personSpan);
                            infoDiv.appendChild(durationSpan);
                        } else {
                            infoDiv.appendChild(personSpan);
                            infoDiv.appendChild(durationSpan);
                        }
                    } else {
                        if (infoText) {
                            infoDiv.textContent = infoText;
                            infoDiv.appendChild(personSpan);
                        } else {
                            infoDiv.appendChild(personSpan);
                        }
                    }
                }
            }

            if (infoText && !marker.childId) {
                infoDiv.textContent = infoText;
            }

            infoContainer.appendChild(infoDiv);
            div.appendChild(infoContainer);
        }

        // ===== جديد: زر الاستراحة ومؤشر الرصيد =====
        if (marker.childId) {
            const child = children.find(c => c.id === marker.childId);
            if (child) {
                // زر الاستراحة
                const breakBtn = document.createElement('button');
                breakBtn.className = 'marker-break-btn';
                breakBtn.title = 'إرسال لاستراحة';
                breakBtn.innerHTML = '☕';
                breakBtn.onclick = (e) => {
                    e.stopPropagation();
                    handleBreakRequest(child);
                };
                div.appendChild(breakBtn);

                // مؤشر الرصيد المتبقي
                if (child.breakAllowance) {
                    const breakIndicator = document.createElement('div');
                    breakIndicator.className = 'break-remaining-indicator';
                    breakIndicator.textContent = `☕ ${child.breakRemaining}/${child.breakAllowance}د`;
                    breakIndicator.title = `الاستراحة المتبقية: ${child.breakRemaining} دقيقة`;
                    div.appendChild(breakIndicator);
                }
            }
        }

        // إضافة وظيفة السحب
        this.makeDraggable(div, marker);

        return div;
    }

    /**
     * جعل العنصر قابلاً للسحب
     */
    makeDraggable(element, marker) {
        let isDragging = false;
        let startX, startY;
        let hasMoved = false;

        element.addEventListener('mousedown', (e) => {
            isDragging = false;
            hasMoved = false;
            startX = e.clientX;
            startY = e.clientY;

            const onMouseMove = (moveEvent) => {
                const dx = moveEvent.clientX - startX;
                const dy = moveEvent.clientY - startY;

                // إذا تحرك أكثر من 5px، نعتبره سحب
                if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                    hasMoved = true;
                    isDragging = true;
                    element.classList.add('dragging');

                    // حساب الموقع الجديد
                    const mapContainer = document.getElementById('mapContainer');
                    const rect = mapContainer.getBoundingClientRect();

                    const newX = ((moveEvent.clientX - rect.left) / rect.width) * 100;
                    const newY = ((moveEvent.clientY - rect.top) / rect.height) * 100;

                    // التأكد من أن النقطة داخل الخريطة
                    const clampedX = Math.max(0, Math.min(100, newX));
                    const clampedY = Math.max(0, Math.min(100, newY));

                    element.style.left = `${clampedX}%`;
                    element.style.top = `${clampedY}%`;

                    // حفظ الإحداثيات مؤقتاً
                    element.dataset.tempX = clampedX;
                    element.dataset.tempY = clampedY;
                }
            };

            const onMouseUp = (upEvent) => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);

                element.classList.remove('dragging');

                if (!hasMoved) {
                    // كان نقراً عادياً
                    if (typeof swapMode !== 'undefined' && swapMode) {
                        // وضع التبديل - اختيار المكان
                        handleMarkerClickInSwapMode(marker.id);
                    } else {
                        // افتح النافذة العادية
                        this.openMarkerModal(marker);
                    }
                } else if (isDragging) {
                    // كان سحباً، احفظ الموقع الجديد
                    const newX = parseFloat(element.dataset.tempX);
                    const newY = parseFloat(element.dataset.tempY);

                    if (!isNaN(newX) && !isNaN(newY)) {
                        // تحديث الموقع في التخزين
                        storage.updateMarker(marker.id, { x: newX, y: newY });
                        this.showNotification('تم تحديث موقع النقطة', 'success');
                    }
                }

                isDragging = false;
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
    }

    /**
     * عرض قائمة الأطفال
     */
    renderChildrenList(children, onChildClick) {
        const listContainer = document.getElementById('childrenList');
        if (!listContainer) return;

        if (children.length === 0) {
            listContainer.innerHTML = '<p class="empty-message">لا يوجد أطفال مضافين</p>';
            return;
        }

        listContainer.innerHTML = '';

        children.forEach(child => {
            const childItem = document.createElement('div');
            childItem.className = 'child-item';
            childItem.onclick = () => onChildClick(child);

            // إضافة الصورة أو الأيقونة
            const photoWrapper = document.createElement('div');
            photoWrapper.style.position = 'relative';
            photoWrapper.style.display = 'inline-block';

            if (child.photoType === 'icon') {
                const iconSpan = document.createElement('span');
                iconSpan.className = 'child-photo-icon';
                iconSpan.textContent = child.photo;
                photoWrapper.appendChild(iconSpan);
            } else {
                const photo = document.createElement('img');
                photo.src = child.photo;
                photo.className = 'child-photo';
                photo.alt = child.name;
                photoWrapper.appendChild(photo);
            }

            if (child.badge) {
                const badgeSpan = document.createElement('span');
                badgeSpan.className = 'child-badge';
                badgeSpan.textContent = child.badge;
                photoWrapper.appendChild(badgeSpan);
            }

            childItem.appendChild(photoWrapper);

            const info = document.createElement('div');
            info.className = 'child-info';

            const name = document.createElement('div');
            name.className = 'child-name';

            // علامة حالة الشيفت
            const statusMap = {
                'waiting': { label: '⏳ انتظار', class: 'child-status-waiting' },
                'ready': { label: '✅ جاهز', class: 'child-status-ready' },
                'active': { label: '🟢 شغال', class: 'child-status-active' },
                'done': { label: '✖️ خلص', class: 'child-status-done' }
            };
            const statusInfo = statusMap[child.shiftStatus] || statusMap['waiting'];
            let nameHTML = child.name;
            nameHTML += ` <span class="child-shift-status ${statusInfo.class}">${statusInfo.label}</span>`;

            if (child.currentMarkerId) {
                const marker = storage.getMarker(child.currentMarkerId);
                const markerName = marker ? (marker.name || 'مكان') : 'مكان';
                nameHTML += ` <span style="color: var(--primary-color); font-size: 11px;">- ${markerName}</span>`;
            }
            name.innerHTML = nameHTML;

            // زر سريع: "أضف للانتظار" لو مش جاهز ومش في مكان
            if (child.shiftStatus !== 'ready' && !child.currentMarkerId) {
                const readyBtn = document.createElement('span');
                readyBtn.className = 'quick-ready-btn';
                readyBtn.textContent = '+ انتظار';
                readyBtn.title = 'اضغط لعمل الشخص جاهز للاستبدال';
                readyBtn.onclick = (e) => {
                    e.stopPropagation();
                    storage.updateChildShift(child.id, { shiftStatus: 'ready' });
                    ui.showNotification(`✅ ${child.name} بقى في الانتظار!`, 'success');
                    renderAll();
                };
                name.appendChild(readyBtn);
            } else if (child.shiftStatus === 'ready') {
                const cancelBtn = document.createElement('span');
                cancelBtn.className = 'quick-cancel-btn';
                cancelBtn.textContent = '✕ إلغاء';
                cancelBtn.title = 'إزالة من الانتظار';
                cancelBtn.onclick = (e) => {
                    e.stopPropagation();
                    storage.updateChildShift(child.id, { shiftStatus: 'waiting' });
                    ui.showNotification(`${child.name} اتبعت من الانتظار`, 'info');
                    renderAll();
                };
                name.appendChild(cancelBtn);
            }

            const status = document.createElement('div');
            status.className = `child-status ${child.state}`;
            const statusText = child.state === 'sitting' ? 'جالس' : 'واقف';
            const genderText = child.gender === 'girl' ? 'بنت' : 'ولد';

            // إضافة مدة الجلوس
            const duration = this.formatDuration(child.placedAt);
            let statusContent = `${genderText} - ${statusText}`;
            if (duration && child.currentMarkerId) {
                statusContent += ` - منذ ${duration}`;
            }

            // معلومات الشيفت
            if (child.shiftStart !== undefined && child.shiftEnd !== undefined) {
                const s = to12Hour(child.shiftStart);
                const e = to12Hour(child.shiftEnd);
                statusContent += ` | شيفت: ${s.label}-${e.label}`;
            }

            // مؤشر إذا كان الشخص في مكان
            if (!child.currentMarkerId) {
                statusContent += ' (بدون مكان)';
                status.style.color = 'var(--text-muted)';
            }

            status.textContent = statusContent;

            info.appendChild(name);
            info.appendChild(status);

            childItem.appendChild(info);
            listContainer.appendChild(childItem);
        });
    }

    /**
     * عرض قائمة الأشخاص في تبويب المناوبات (اللوحة اليسرى)
     */
    renderShiftPersonsList(children, onChildClick) {
        const listContainer = document.getElementById('shiftPersonsList');

        if (!listContainer) return;

        if (children.length === 0) {
            listContainer.innerHTML = '<p class="empty-message">لا يوجد أشخاص - اضف شخص جديد</p>';
            return;
        }

        listContainer.innerHTML = '';

        children.forEach(child => {
            const childItem = document.createElement('div');
            childItem.className = 'child-item';
            childItem.onclick = () => onChildClick(child);

            const photoWrapper = document.createElement('div');
            photoWrapper.style.position = 'relative';
            photoWrapper.style.display = 'inline-block';

            if (child.photoType === 'icon') {
                const iconSpan = document.createElement('span');
                iconSpan.className = 'child-photo-icon';
                iconSpan.textContent = child.photo;
                photoWrapper.appendChild(iconSpan);
            } else {
                const photo = document.createElement('img');
                photo.src = child.photo;
                photo.className = 'child-photo';
                photo.alt = child.name;
                photoWrapper.appendChild(photo);
            }

            if (child.badge) {
                const badgeSpan = document.createElement('span');
                badgeSpan.className = 'child-badge';
                badgeSpan.textContent = child.badge;
                photoWrapper.appendChild(badgeSpan);
            }

            childItem.appendChild(photoWrapper);

            const info = document.createElement('div');
            info.className = 'child-info';

            const name = document.createElement('div');
            name.className = 'child-name';
            name.textContent = child.name;

            const status = document.createElement('div');
            status.className = `child-status ${child.state}`;
            const statusText = child.state === 'sitting' ? 'جالس' : 'واقف';
            const genderText = child.gender === 'girl' ? 'بنت' : 'ولد';
            status.textContent = `${genderText} - ${statusText}`;

            if (child.currentMarkerId) {
                const marker = storage.getMarker(child.currentMarkerId);
                if (marker) {
                    status.textContent += ` - ${marker.name}`;
                }
            }

            info.appendChild(name);
            info.appendChild(status);
            childItem.appendChild(info);
            listContainer.appendChild(childItem);
        });
    }

    /**
     * عرض قائمة الانتظار (الناس الجاهزين)
     */
    renderWaitingList() {
        const container = document.getElementById('waitingList');
        const countEl = document.getElementById('waitingCount');

        if (countEl) countEl.textContent = storage.getReadyChildren().length;

        if (!container) return;

        const readyChildren = storage.getReadyChildren();

        container.innerHTML = '';

        const allChildren = storage.getChildren();
        const availableToAdd = allChildren.filter(c => c.shiftStatus !== 'ready' && !c.currentMarkerId);

        if (availableToAdd.length > 0) {
            const addSection = document.createElement('div');
            addSection.className = 'waiting-add-section';
            addSection.innerHTML = `
                <button class="waiting-add-btn">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    إضافة للانتظار
                </button>
                <div class="waiting-add-dropdown" id="waitingAddDropdown">
                    ${availableToAdd.map(c => {
                        let photo = c.photoType === 'icon'
                            ? `<span style="font-size:18px;">${c.photo}</span>`
                            : `<img src="${c.photo}" style="width:24px;height:24px;border-radius:50%;object-fit:cover;">`;
                        return `
                            <div class="waiting-add-item" data-child-id="${c.id}">
                                ${photo}
                                <span>${c.name}</span>
                                <div class="waiting-add-item-actions">
                                    <button class="waiting-add-action-btn waiting-add-ready" data-child-id="${c.id}" title="إضافة جاهز + استبدال فوري">جاهز</button>
                                    <button class="waiting-add-action-btn waiting-add-wait" data-child-id="${c.id}" title="إضافة في الانتظار">انتظار</button>
                                </div>
                            </div>`;
                    }).join('')}
                </div>
            `;
            container.appendChild(addSection);

            addSection.querySelector('.waiting-add-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                addSection.querySelector('.waiting-add-dropdown').classList.toggle('active');
            });

            addSection.querySelectorAll('.waiting-add-ready').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const childId = btn.dataset.childId;
                    const child = storage.getChild(childId);
                    storage.updateChildShift(childId, { shiftStatus: 'ready' });
                    const finished = storage.getFinishedShiftChildren();
                    if (finished.length > 0) {
                        const success = storage.replaceChild(finished[0].id, childId);
                        if (success) {
                            ui.showNotification(`✅ ${child.name} بدل ${finished[0].name} فوراً!`, 'success');
                        } else {
                            ui.showNotification(`✅ ${child.name} بقى جاهز في الانتظار`, 'success');
                        }
                    } else {
                        ui.showNotification(`✅ ${child.name} بقى جاهز في الانتظار`, 'success');
                    }
                    renderAll();
                });
            });

            addSection.querySelectorAll('.waiting-add-wait').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const childId = btn.dataset.childId;
                    const child = storage.getChild(childId);
                    storage.updateChildShift(childId, { shiftStatus: 'waiting' });
                    ui.showNotification(`${child.name} في الانتظار`, 'info');
                    renderAll();
                });
            });
        }

        if (readyChildren.length === 0 && availableToAdd.length === 0) {
            container.innerHTML = '<p class="empty-message" style="font-size: 12px;">لا يوجد أشخاص في الانتظار</p>';
            return;
        }

        readyChildren.forEach(child => {
            const item = document.createElement('div');
            item.className = 'waiting-item';

            let photoHTML = '';
            if (child.photoType === 'icon') {
                photoHTML = `<span style="font-size: 24px;">${child.photo}</span>`;
            } else {
                photoHTML = `<img src="${child.photo}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;" alt="${child.name}">`;
            }

            let shiftText = '';
            if (child.shiftStart !== undefined && child.shiftEnd !== undefined) {
                const s = to12Hour(child.shiftStart);
                const e = to12Hour(child.shiftEnd);
                shiftText = `شيفت: ${s.label} - ${e.label}`;
            }

            item.innerHTML = `
                <div class="waiting-item-photo-wrap">
                    ${photoHTML}
                    <button class="waiting-ready-toggle ready-on" data-child-id="${child.id}" title="جاهز للاستبدال">✓</button>
                </div>
                <div class="waiting-item-info">
                    <div class="waiting-item-name">${child.name}</div>
                    <div class="waiting-item-shift">${shiftText}</div>
                </div>
                <div class="waiting-item-actions">
                    <button class="waiting-btn waiting-btn-activate" data-child-id="${child.id}" title="فعّل الآن">تفعيل</button>
                    <button class="waiting-btn waiting-btn-remove" data-child-id="${child.id}" title="إلغاء الانتظار">إلغاء</button>
                </div>
            `;

            container.appendChild(item);
        });

        container.querySelectorAll('.waiting-ready-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const childId = btn.dataset.childId;
                storage.updateChildShift(childId, { shiftStatus: 'waiting' });
                ui.showNotification('تم إلغاء جاهزية الشخص', 'info');
                renderAll();
            });
        });

        container.querySelectorAll('.waiting-btn-activate').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const childId = btn.dataset.childId;
                this.onWaitingActivate && this.onWaitingActivate(childId);
            });
        });

        container.querySelectorAll('.waiting-btn-remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const childId = btn.dataset.childId;
                storage.updateChildShift(childId, { shiftStatus: 'waiting' });
                ui.showNotification('تمت الإزالة من الانتظار', 'info');
                renderAll();
            });
        });

        this.renderWaitingBottom();
    }

    renderWaitingBottom() {
        const container = document.getElementById('waitingBottomList');
        const countEl = document.getElementById('waitingBottomCount');
        if (!container || !countEl) return;

        const allChildren = storage.getChildren();
        const waitingChildren = allChildren.filter(c => c.shiftStatus === 'ready' || (c.shiftStatus === 'waiting'));
        countEl.textContent = waitingChildren.length;

        if (waitingChildren.length === 0) {
            container.innerHTML = '<div class="waiting-bottom-empty">لا يوجد أشخاص في الانتظار</div>';
            return;
        }

        container.innerHTML = '';

        waitingChildren.forEach(child => {
            const chip = document.createElement('div');
            chip.className = 'waiting-person-chip' + (child.shiftStatus === 'ready' ? ' is-ready' : '');

            let photoHTML = '';
            if (child.photoType === 'icon') {
                photoHTML = `<span class="chip-icon">${child.photo}</span>`;
            } else {
                photoHTML = `<img class="chip-photo" src="${child.photo}" alt="${child.name}">`;
            }

            const statusClass = child.shiftStatus === 'ready' ? 'ready' : 'waiting';
            const statusText = child.shiftStatus === 'ready' ? 'جاهز' : 'انتظار';

            chip.innerHTML = `
                ${photoHTML}
                <span class="chip-name">${child.name}</span>
                <span class="chip-status ${statusClass}">${statusText}</span>
            `;

            chip.addEventListener('click', () => {
                if (child.shiftStatus === 'ready') {
                    storage.updateChildShift(child.id, { shiftStatus: 'waiting' });
                    ui.showNotification(`${child.name} في الانتظار`, 'info');
                } else {
                    storage.updateChildShift(child.id, { shiftStatus: 'ready' });
                    ui.showNotification(`${child.name} بقى جاهز`, 'success');
                }
                renderAll();
            });

            container.appendChild(chip);
        });
    }

    /**
     * تحديث الإحصائيات
     */
    updateStatistics(stats) {
        const boysEl = document.getElementById('boysCount');
        const girlsEl = document.getElementById('girlsCount');
        const sittingEl = document.getElementById('sittingCount');
        const standingEl = document.getElementById('standingCount');
        if (boysEl) boysEl.textContent = stats.boys;
        if (girlsEl) girlsEl.textContent = stats.girls;
        if (sittingEl) sittingEl.textContent = stats.sitting;
        if (standingEl) standingEl.textContent = stats.standing;
    }

    /**
     * فتح نافذة إضافة/تعديل مكان
     */
    openMarkerModal(marker = null) {
        const modal = document.getElementById('markerModal');
        const form = document.getElementById('markerForm');
        const title = document.getElementById('markerModalTitle');

        // إعادة تعيين النموذج
        form.reset();

        if (marker) {
            // تعديل مكان موجود
            title.textContent = 'تعديل المكان';
            document.getElementById('markerId').value = marker.id;
            document.getElementById('markerName').value = marker.name || '';
            document.getElementById('markerX').value = marker.x;
            document.getElementById('markerY').value = marker.y;
            document.getElementById('markerType').value = marker.type || 'mixed';
            document.getElementById('markerPositionType').value = marker.positionType || 'sitting';
            document.getElementById('markerAllowBreak').checked = marker.allowBreak || false;
        } else {
            // مكان جديد
            title.textContent = 'إضافة مكان جديد';
            document.getElementById('markerId').value = '';
            document.getElementById('markerName').value = '';
            document.getElementById('markerX').value = '';
            document.getElementById('markerY').value = '';
            document.getElementById('markerType').value = 'mixed';
            document.getElementById('markerPositionType').value = 'sitting';
        }

        // تحديث قائمة الأطفال
        this.updateMarkerChildSelect(marker?.childId);

        modal.classList.add('active');
    }

    /**
     * تحديث قائمة اختيار الطفل للمكان
     */
    updateMarkerChildSelect(selectedChildId = null) {
        const select = document.getElementById('markerChild');
        const children = storage.getChildren();
        const markers = storage.getMarkers();

        select.innerHTML = '<option value="">-- لا يوجد --</option>';

        children.forEach(child => {
            const option = document.createElement('option');
            option.value = child.id;
            const childMarker = child.currentMarkerId ? markers.find(m => m.id === child.currentMarkerId) : null;
            if (childMarker) {
                option.textContent = `${child.name} ← ${childMarker.name || 'مكان بدون اسم'}`;
            } else {
                option.textContent = `${child.name} ← لا يوجد مكان`;
            }
            if (child.id === selectedChildId) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    /**
     * فتح نافذة إضافة/تعديل طفل
     */
    openChildModal(child = null) {
        const modal = document.getElementById('childModal');
        const form = document.getElementById('childForm');
        const title = document.getElementById('childModalTitle');

        // إعادة تعيين النموذج
        form.reset();
        this.clearPhotoPreview();

        if (child) {
            // تعديل طفل موجود
            title.textContent = 'تعديل البيانات';
            document.getElementById('childId').value = child.id;
            document.getElementById('childName').value = child.name;
            document.getElementById('childGender').value = child.gender;

            // تحديد نوع الصورة
            if (child.photoType === 'icon') {
                document.getElementById('photoIcon').checked = true;
                this.selectedPhotoType = 'icon';
                this.selectIcon(child.photo);
            } else {
                document.getElementById('photoUpload').checked = true;
                this.selectedPhotoType = 'upload';
                this.showPhotoPreview(child.photo);
            }

            // تحديد اللقب
            const badge = child.badge || '';
            const badgeRadio = document.querySelector(`input[name="badgeOption"][value="${badge}"]`);
            if (badgeRadio) {
                badgeRadio.checked = true;
            }

            // بيانات الشيفت (نظام 12 ساعة)
            if (child.shiftStart !== undefined && child.shiftStart !== null) {
                const s = to12Hour(child.shiftStart);
                document.getElementById('shiftStartHour').value = s.hour;
                document.getElementById('shiftStartPeriod').value = s.period;
            } else {
                document.getElementById('shiftStartHour').value = '';
            }
            if (child.shiftEnd !== undefined && child.shiftEnd !== null) {
                const e = to12Hour(child.shiftEnd);
                document.getElementById('shiftEndHour').value = e.hour;
                document.getElementById('shiftEndPeriod').value = e.period;
            } else {
                document.getElementById('shiftEndHour').value = '';
            }

            // حالة الشخص
            const statusRadio = document.querySelector(`input[name="shiftStatus"][value="${child.shiftStatus || 'waiting'}"]`);
            if (statusRadio) statusRadio.checked = true;

        } else {
            // طفل جديد
            title.textContent = 'إضافة شخص';

            // بيانات الشيفت - افتراضي فارغ
            document.getElementById('shiftStartHour').value = '';
            document.getElementById('shiftStartPeriod').value = 'AM';
            document.getElementById('shiftEndHour').value = '';
            document.getElementById('shiftEndPeriod').value = 'PM';

            // حالة افتراضية: في الانتظار
            const defaultStatus = document.querySelector('input[name="shiftStatus"][value="waiting"]');
            if (defaultStatus) defaultStatus.checked = true;
        }

        // تحديث قائمة الأماكن
        this.updateChildMarkerSelect(child?.currentMarkerId);

        // تحميل الأيقونات الجاهزة
        this.loadIcons(child?.gender || 'girl');

        modal.classList.add('active');
    }

    /**
     * تحديث قائمة اختيار المكان للطفل
     * تظهر فقط الأماكن الفارغة (بدون أشخاص) أو المكان المختار حالياً
     */
    updateChildMarkerSelect(selectedMarkerId = null, gender = 'girl') {
        const select = document.getElementById('childMarker');
        const markers = storage.getMarkers();
        const children = storage.getChildren();

        select.innerHTML = '<option value="">-- اختر المكان --</option>';

        markers.forEach(marker => {
            if (marker.type !== 'mixed' &&
                ((marker.type === 'girls' && gender !== 'girl') ||
                 (marker.type === 'boys' && gender !== 'boy'))) {
                return;
            }

            if (marker.childId && marker.childId !== selectedMarkerId) {
                return;
            }

            const option = document.createElement('option');
            option.value = marker.id;

            const markerLabel = marker.name || 'مكان بدون اسم';
            const typeText = this.getMarkerTypeText(marker.type);
            if (marker.childId && marker.childId === selectedMarkerId) {
                option.textContent = `${markerLabel} (${typeText}) - أنت هنا`;
            } else {
                option.textContent = `${markerLabel} (${typeText}) - فاضي`;
            }

            if (marker.id === selectedMarkerId) {
                option.selected = true;
            }

            select.appendChild(option);
        });

        // إذا لم تكن هناك أماكن فارغة
        if (select.options.length === 1) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = '-- لا توجد أماكن فارغة --';
            option.disabled = true;
            select.appendChild(option);
        }
    }

    /**
     * الحصول على نص نوع المكان
     */
    getMarkerTypeText(type) {
        switch (type) {
            case 'girls': return 'بنات فقط';
            case 'boys': return 'أولاد فقط';
            case 'mixed': return 'مختلط';
            default: return 'غير محدد';
        }
    }

    /**
     * تحميل الأيقونات الجاهزة
     */
    loadIcons(gender = 'girl') {
        const grid = document.getElementById('iconsGrid');
        grid.innerHTML = '';

        // أيقونات بسيطة باستخدام emoji
        const girlsIcons = ['👧', '👩‍🦰', '👩‍🦱', '👩', '🙆‍♀️', '💃', '👩‍🎓', '👩‍🏫'];
        const boysIcons = ['👦', '👨‍🦰', '👨‍🦱', '👨', '🙆‍♂️', '🕺', '👨‍🎓', '👨‍🏫'];

        const icons = gender === 'girl' ? girlsIcons : boysIcons;

        icons.forEach(icon => {
            const div = document.createElement('div');
            div.className = 'icon-option';
            div.textContent = icon;
            div.onclick = () => this.selectIcon(icon);

            if (this.selectedIcon === icon) {
                div.classList.add('selected');
            }

            grid.appendChild(div);
        });
    }

    /**
     * اختيار أيقونة
     */
    selectIcon(icon) {
        this.selectedIcon = icon;
        this.selectedPhotoType = 'icon';

        // تحديث التحديد البصري
        document.querySelectorAll('.icon-option').forEach(el => {
            el.classList.remove('selected');
            if (el.textContent === icon) {
                el.classList.add('selected');
            }
        });

        // عرض معاينة
        const preview = document.getElementById('photoPreview');
        preview.innerHTML = `<span style="font-size: 50px;">${icon}</span>`;
    }

    /**
     * عرض معاينة الصورة المرفوعة
     */
    showPhotoPreview(photoUrl) {
        const preview = document.getElementById('photoPreview');
        preview.innerHTML = `<img src="${photoUrl}" alt="معاينة">`;
    }

    /**
     * مسح معاينة الصورة
     */
    clearPhotoPreview() {
        this.selectedIcon = null;
        this.selectedPhotoType = 'upload';
        document.getElementById('photoPreview').innerHTML = '<span>لا توجد صورة</span>';
        document.querySelectorAll('.icon-option').forEach(el => el.classList.remove('selected'));
    }

    /**
     * فتح نافذة التأكيد
     */
    openConfirmModal(message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        document.getElementById('confirmMessage').textContent = message;
        this.confirmCallback = onConfirm;

        modal.classList.add('active');
    }

    /**
     * تنفيذ التأكيد
     */
    executeConfirm() {
        if (this.confirmCallback) {
            this.confirmCallback();
            this.confirmCallback = null;
        }
        closeModal('confirmModal');
    }

    /**
     * إضافة تأثير تغيير الحالة
     */
    addStatusChangeEffect(markerId) {
        const marker = document.querySelector(`[data-marker-id="${markerId}"]`);
        if (marker) {
            marker.classList.add('status-changing');
            setTimeout(() => {
                marker.classList.remove('status-changing');
            }, 500);
        }
    }

    /**
     * إظهار إشعار
     */
    showNotification(message, type = 'info') {
        // إنشاء عنصر الإشعار
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : '#3498db'};
            color: white;
            padding: 15px 25px;
            border-radius: 5px;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
            z-index: 10000;
            animation: slideDown 0.3s ease-out;
        `;

        document.body.appendChild(notification);

        // إزالة الإشعار بعد 3 ثواني
        setTimeout(() => {
            notification.style.animation = 'slideUp 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // ===== دوال الواجهة الجديدة =====

    /**
     * فتح نافذة اختيار مدة الاستراحة
     */
    openBreakDurationModal(child, onConfirm) {
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.id = 'breakDurationModal';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 350px;">
                <h3>مدة الاستراحة</h3>
                <p style="margin-bottom: 15px;">الرصيد المتبقي: ${child.breakRemaining} دقيقة</p>

                <div class="form-group">
                    <label>اختر المدة:</label>
                    <select id="breakDurationSelect" style="width: 100%; padding: 10px; border: 1px solid var(--border-color); border-radius: var(--radius);">
                        <option value="15">15 دقيقة</option>
                        <option value="30" selected>30 دقيقة</option>
                        <option value="45">45 دقيقة</option>
                        <option value="60">60 دقيقة</option>
                    </select>
                </div>

                <div class="form-actions">
                    <button class="btn btn-primary" id="confirmBreakDuration">إرسال</button>
                    <button class="btn btn-secondary" onclick="closeModal('breakDurationModal')">إلغاء</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        document.getElementById('confirmBreakDuration').onclick = () => {
            const duration = parseInt(document.getElementById('breakDurationSelect').value);
            onConfirm(duration);
            modal.remove();
        };
    }

    /**
     * رسم قائمة المناوبات
     */
    renderShiftsManagement() {
        const shifts = storage.getShifts();
        const allChildren = storage.getChildren();
        const container = document.getElementById('tabShiftsManagement');

        if (!container) return;

        // مسح المحتوى الحالي ما عدا أزرار الإضافة
        const addShiftBtn = document.getElementById('addNewShiftBtn');
        const createPersonBtn = document.getElementById('createPersonForShiftBtn');
        container.innerHTML = '';

        // إنشاء حاوية الأزرار العلوية
        const topActions = document.createElement('div');
        topActions.className = 'shift-top-actions';
        if (addShiftBtn) topActions.appendChild(addShiftBtn);
        if (createPersonBtn) topActions.appendChild(createPersonBtn);
        container.appendChild(topActions);

        // فحص إذا كنا في وقت مناوبة معينة
        const now = new Date();
        const cairoTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
        const currentHour = cairoTime.getHours();

        // عرض جميع المناوبات (الافتراضية + المخصصة)
        Object.entries(shifts).forEach(([shiftId, shift]) => {
            const members = storage.getShiftMembers(shiftId);

            // فحص إذا المناوبة دي شغالة دلوقتي
            let isActiveShift = false;
            if (shift.startTime < shift.endTime) {
                isActiveShift = currentHour >= shift.startTime && currentHour < shift.endTime;
            } else {
                isActiveShift = currentHour >= shift.startTime || currentHour < shift.endTime;
            }

            const card = document.createElement('div');
            card.className = 'shift-management-card';
            card.dataset.shift = shiftId;

            const isDefault = ['morning', 'evening', 'night'].includes(shiftId);

            // تنسيق الوقت
            const timeDisplay = shift.startTime < 12 && shift.endTime <= 12
                ? `${shift.startTime} ص - ${shift.endTime === 12 ? 12 : shift.endTime % 12} ص`
                : shift.startTime < 12 && shift.endTime > 12
                ? `${shift.startTime} ص - ${shift.endTime % 12 || 12} م`
                : `${shift.startTime % 12 || 12} م - ${shift.endTime % 12 || 12} م`;

            // عدد الأشخاص النشطين في الخريطة
            const activeMembers = members.filter(m => m.currentMarkerId);

            card.innerHTML = `
                <div class="shift-card-header ${shiftId}">
                    <div class="shift-header-info">
                        <span class="shift-icon">${shiftId === 'morning' ? '☀️' : shiftId === 'evening' ? '🌅' : shiftId === 'night' ? '🌙' : '⭐'}</span>
                        <div>
                            <strong>${shift.name}</strong>
                            <small class="shift-time-badge">${timeDisplay}</small>
                        </div>
                    </div>
                    <div class="shift-header-right">
                        ${isActiveShift ? '<span class="shift-member-status active">🟢 شغالة</span>' : '<span class="shift-member-status waiting">⚪ فاضية</span>'}
                        <span class="shift-member-count">${activeMembers.length}/${members.length}</span>
                        ${!isDefault ? `<button class="shift-member-remove" onclick="deleteShift('${shiftId}')" title="حذف المناوبة" style="background: rgba(239,68,68,0.15); border: none; padding: 4px 8px; border-radius: var(--radius-xs); cursor: pointer; font-size: 12px;">🗑️</button>` : ''}
                    </div>
                </div>
                <div class="shift-members-section">
                    <div class="shift-members-label">أعضاء المناوبة</div>
                    <div class="shift-members-list" id="${shiftId}MembersList">
                        ${members.length === 0 ? '<div class="shift-empty-members">لا يوجد أعضاء بعد</div>' : members.map(member => {
                            const isOnMap = !!member.currentMarkerId;
                            const isFinished = member.shiftStatus === 'done';
                            const isReady = member.shiftStatus === 'ready';
                            const isActive = member.shiftStatus === 'active';

                            // حساب المدة من placedAt
                            let timeDisplay = '';
                            if (member.placedAt) {
                                const elapsed = Date.now() - member.placedAt;
                                const hours = Math.floor(elapsed / 3600000);
                                const minutes = Math.floor((elapsed % 3600000) / 60000);
                                if (hours > 0) timeDisplay = `${hours}س ${minutes}د`;
                                else timeDisplay = `${minutes}د`;
                            }

                            // حساب الوقت المتبقي للشيفت
                            let shiftTimeLeft = '';
                            if (member.shiftEnd && isActive) {
                                const timeLeft = member.shiftEnd - currentHour;
                                if (timeLeft > 0) shiftTimeLeft = `متبقي ${timeLeft}س`;
                                else shiftTimeLeft = 'خلص شيفتو';
                            }

                            // تحديد اللون والحالة
                            let statusClass = '';
                            let statusLabel = '';
                            if (isFinished) {
                                statusClass = 'finished';
                                statusLabel = '⏰ خلص شيفت';
                            } else if (isReady) {
                                statusClass = 'ready-status';
                                statusLabel = '⏳ جاهز';
                            } else if (isOnMap) {
                                statusClass = 'on-map';
                                statusLabel = `🟢 على الخريطة ${timeDisplay ? '(' + timeDisplay + ')' : ''}`;
                            } else {
                                statusClass = 'waiting-status';
                                statusLabel = '⚪ في الانتظار';
                            }

                            return `
                            <div class="shift-member-item ${statusClass}">
                                <div class="people-checkbox-icon ${member.gender}" style="width: 28px; height: 28px;">
                                    ${member.photoType === 'icon' ? member.photo : (member.gender === 'girl' ? '👧' : '👦')}
                                </div>
                                <div class="shift-member-info">
                                    <span class="shift-member-name">${member.name}</span>
                                    <span class="shift-member-status-line ${statusClass}">${statusLabel}</span>
                                    ${timeDisplay ? `<span class="shift-member-time">⏱ ${timeDisplay}</span>` : ''}
                                    ${shiftTimeLeft ? `<span class="shift-member-time-left">${shiftTimeLeft}</span>` : ''}
                                </div>
                                <button class="shift-member-ready-btn" onclick="markShiftMemberReady('${shiftId}', '${member.id}')" title="جاهز - التبديل">
                                    ✓ جاهز
                                </button>
                                <button class="shift-member-remove" onclick="removeMemberFromShift('${shiftId}', '${member.id}')" title="إزالة العضو">✕</button>
                            </div>
                            `;
                        }).join('')}
                    </div>
                </div>
                <button class="btn btn-add-member btn-block" data-shift="${shiftId}">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    إضافة عضو للمناوبة
                </button>
            `;

            container.appendChild(card);
        });
    }

    /**
     * فتح نافذة إضافة عضو
     */
    openAddMemberModal(shiftId) {
        document.getElementById('targetShiftId').value = shiftId;

        const shift = storage.getShift(shiftId);
        const allChildren = storage.getChildren();
        const currentMemberIds = shift?.memberIds || [];

        const available = allChildren.filter(c => !currentMemberIds.includes(c.id));

        const container = document.getElementById('availableMembersList');

        // إضافة خانة البحث
        const searchHTML = `
            <div class="form-group" style="margin-bottom: 10px;">
                <input type="text" id="memberSearchInput" placeholder="🔍 بحث عن عضو..." style="width: 100%; padding: 8px; border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
            </div>
            <div id="membersListContent">
                ${available.map(child => `
                    <label class="people-checkbox-item">
                        <input type="checkbox" name="memberSelect" value="${child.id}">
                        <div class="people-checkbox-icon ${child.gender}" style="width: 32px; height: 32px;">
                            ${child.photoType === 'icon' ? child.photo : (child.gender === 'girl' ? '👧' : '👦')}
                        </div>
                        <span class="people-checkbox-name">${child.name}</span>
                        <span class="people-checkbox-gender">${child.gender === 'girl' ? 'بنت' : 'ولد'}</span>
                    </label>
                `).join('')}
            </div>
        `;

        container.innerHTML = searchHTML;

        // إضافة وظيفة البحث
        document.getElementById('memberSearchInput').addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            const items = container.querySelectorAll('.people-checkbox-item');
            items.forEach(item => {
                const name = item.querySelector('.people-checkbox-name').textContent.toLowerCase();
                item.style.display = name.includes(searchTerm) ? 'flex' : 'none';
            });
        });

        document.getElementById('addMemberModal').classList.add('active');
    }
}

/**
 * إغلاق نافذة منبثقة
 */
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.remove('active');
}

/**
 * إضافة تأثيرات CSS للإشعارات
 */
const style = document.createElement('style');
style.textContent = `
    @keyframes slideDown {
        from {
            opacity: 0;
            transform: translateX(-50%) translateY(-20px);
        }
        to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
    }

    @keyframes slideUp {
        from {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
        to {
            opacity: 0;
            transform: translateX(-50%) translateY(-20px);
        }
    }
`;
document.head.appendChild(style);

// إنشاء نسخة واحدة
const ui = new UIManager();

/**
 * تأكيد إضافة الأعضاء
 */
function confirmAddMembers() {
    const shiftId = document.getElementById('targetShiftId').value;
    const checkboxes = document.querySelectorAll('input[name="memberSelect"]:checked');

    const selectedIds = Array.from(checkboxes).map(cb => cb.value);

    selectedIds.forEach(childId => {
        storage.addMemberToShift(shiftId, childId);
    });

    closeModal('addMemberModal');
    ui.showNotification(`تم إضافة ${selectedIds.length} عضو للمناوبة`, 'success');
    ui.renderShiftsManagement();
    renderAll();
}

/**
 * إزالة عضو من المناوبة
 */
function removeMemberFromShift(shiftId, childId) {
    storage.removeMemberFromShift(shiftId, childId);
    ui.showNotification('تمت الإزالة', 'success');
    ui.renderShiftsManagement();
    renderAll();
}

// تصدير الدوال للاستخدام العام
window.confirmAddMembers = confirmAddMembers;
window.removeMemberFromShift = removeMemberFromShift;
