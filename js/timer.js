/**
 * مدير المؤقتات
 * يدير المؤقتات المنفصلة للبنات والأولاد
 */

class TimerManager {
    constructor() {
        this.girlsTimer = null;
        this.boysTimer = null;
        this.girlsDuration = 60; // دقيقة
        this.boysDuration = 60;  // دقيقة
        this.onGirlsCycleComplete = null;
        this.onBoysCycleComplete = null;
    }

    /**
     * بدء مؤقت البنات
     */
    startGirlsTimer() {
        this.stopGirlsTimer();

        const intervalMs = this.girlsDuration * 60 * 1000;
        console.log(`بدء مؤقت البنات: ${this.girlsDuration} دقيقة (${intervalMs} مللي ثانية)`);

        this.girlsTimer = setInterval(() => {
            console.log('*** اكتملت دورة البنات ***');
            if (this.onGirlsCycleComplete) {
                this.onGirlsCycleComplete();
            } else {
                console.log('لا يوجد callback للبنات!');
            }
        }, intervalMs);

        console.log('مؤقت البنات تم تشغيله:', this.girlsTimer !== null);
    }

    /**
     * بدء مؤقت الأولاد
     */
    startBoysTimer() {
        this.stopBoysTimer();

        const intervalMs = this.boysDuration * 60 * 1000;
        console.log(`بدء مؤقت الأولاد: ${this.boysDuration} دقيقة (${intervalMs} مللي ثانية)`);

        this.boysTimer = setInterval(() => {
            console.log('*** اكتملت دورة الأولاد ***');
            if (this.onBoysCycleComplete) {
                this.onBoysCycleComplete();
            } else {
                console.log('لا يوجد callback للأولاد!');
            }
        }, intervalMs);

        console.log('مؤقت الأولاد تم تشغيله:', this.boysTimer !== null);
    }

    /**
     * إيقاف مؤقت البنات
     */
    stopGirlsTimer() {
        if (this.girlsTimer) {
            clearInterval(this.girlsTimer);
            this.girlsTimer = null;
            console.log('تم إيقاف مؤقت البنات');
        }
    }

    /**
     * إيقاف مؤقت الأولاد
     */
    stopBoysTimer() {
        if (this.boysTimer) {
            clearInterval(this.boysTimer);
            this.boysTimer = null;
            console.log('تم إيقاف مؤقت الأولاد');
        }
    }

    /**
     * إيقاف جميع المؤقتات
     */
    stopAllTimers() {
        this.stopGirlsTimer();
        this.stopBoysTimer();
    }

    /**
     * تعيين مدة دورة البنات
     */
    setGirlsDuration(minutes) {
        this.girlsDuration = minutes;
        console.log(`تحديث مدة دورة البنات: ${minutes} دقيقة`);

        // إعادة تشغيل المؤقت إذا كان يعمل
        if (this.girlsTimer) {
            console.log('إعادة تشغيل مؤقت البنات بالمدة الجديدة');
            this.startGirlsTimer();
        } else {
            console.log('مؤقت البنات غير شغال - لن يبدأ تلقائياً');
        }
    }

    /**
     * تعيين مدة دورة الأولاد
     */
    setBoysDuration(minutes) {
        this.boysDuration = minutes;
        console.log(`تحديث مدة دورة الأولاد: ${minutes} دقيقة`);

        // إعادة تشغيل المؤقت إذا كان يعمل
        if (this.boysTimer) {
            console.log('إعادة تشغيل مؤقت الأولاد بالمدة الجديدة');
            this.startBoysTimer();
        } else {
            console.log('مؤقت الأولاد غير شغال - لن يبدأ تلقائياً');
        }
    }

    /**
     * الحصول على المدة المتبقية لدورة البنات
     */
    getGirlsRemainingTime() {
        // هذه دالة مساعدة للحصول على الوقت المتبقي
        // يمكن تطويرها لحساب الوقت الفعلي
        return this.girlsDuration;
    }

    /**
     * الحصول على المدة المتبقية لدورة الأولاد
     */
    getBoysRemainingTime() {
        // هذه دالة مساعدة للحصول على الوقت المتبقي
        // يمكن تطويرها لحساب الوقت الفعلي
        return this.boysDuration;
    }

    /**
     * التحقق من حالة المؤقتات
     */
    isGirlsTimerRunning() {
        return this.girlsTimer !== null;
    }

    /**
     * التحقق من حالة مؤقت الأولاد
     */
    isBoysTimerRunning() {
        return this.boysTimer !== null;
    }
}

// إنشاء نسخة واحدة
const timerManager = new TimerManager();
