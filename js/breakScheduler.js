/**
 * خوارزمية جدولة الاستراحات
 * تحدد متى يمكن للشخص الذهاب لاستراحة وتختار البديل المناسب
 */

class BreakScheduler {
  constructor(storage) {
    this.storage = storage;
  }

  /**
   * التحقق من أن الشخص يمكنه الذهاب لاستراحة
   */
  canGoOnBreak(childId) {
    const child = this.storage.getChild(childId);
    if (!child) return { allowed: false, reason: 'الشخص غير موجود' };

    // 1. يجب أن يكون في مكان
    if (!child.currentMarkerId) {
      return { allowed: false, reason: 'ليس في مكان' };
    }

    // 2. يجب أن يكون له رصيد استراحة متبقي
    if (child.breakRemaining <= 0) {
      return { allowed: false, reason: 'انتهى رصيد الاستراحة' };
    }

    // 3. لا يكون في استراحة بالفعل
    if (child.currentBreakId) {
      return { allowed: false, reason: 'في استراحة بالفعل' };
    }

    const now = Date.now();
    const timeSincePlaced = child.placedAt ? now - child.placedAt : 0;
    const timeSinceLastBreak = this.getTimeSinceLastBreak(child);

    // 4. على الأقل 30 دقيقة في المكان قبل أول استراحة
    const MIN_TIME_BEFORE_FIRST_BREAK = 30 * 60 * 1000;
    if (timeSincePlaced < MIN_TIME_BEFORE_FIRST_BREAK && !child.breakHistory?.length) {
      return { allowed: false, reason: 'يجب العمل 30 دقيقة قبل أول استراحة' };
    }

    // 5. على الأقل ساعة بين الاستراحات
    const MIN_TIME_BETWEEN_BREAKS = 60 * 60 * 1000;
    if (timeSinceLastBreak < MIN_TIME_BETWEEN_BREAKS && child.breakHistory?.length > 0) {
      return { allowed: false, reason: 'يجب الانتظار ساعة بين الاستراحات' };
    }

    // 6. التحقق من توفر بديل
    const hasReplacement = this.hasAvailableReplacement(child);
    if (!hasReplacement) {
      return { allowed: false, reason: 'لا يوجد بديل متاح' };
    }

    return { allowed: true };
  }

  /**
   * الحصول على الوقت منذ آخر استراحة
   */
  getTimeSinceLastBreak(child) {
    if (!child.breakHistory || child.breakHistory.length === 0) {
      return Infinity;
    }

    const lastBreak = child.breakHistory[child.breakHistory.length - 1];
    return Date.now() - lastBreak.startedAt;
  }

  /**
   * التحقق من وجود بديل متاح
   */
  hasAvailableReplacement(child) {
    const currentMarker = this.storage.getMarker(child.currentMarkerId);
    if (!currentMarker) return false;

    // إذا كان المكان "break-able"، لا نحتاج بديل
    if (currentMarker.allowBreak) {
      return true;
    }

    // البحث عن بديل من نفس المناوبة
    const shift = this.storage.getShift(child.shiftId);
    if (!shift) return false;

    const shiftMembers = this.storage.getShiftMembers(child.shiftId);

    // البحث عن شخص جاهز (ليس في مكان)
    const available = shiftMembers.filter(m =>
      !m.currentMarkerId &&
      m.id !== child.id &&
      m.breakRemaining > 0
    );

    return available.length > 0;
  }

  /**
   * اختيار البديل المناسب تلقائياً
   */
  findReplacement(child) {
    const currentMarker = this.storage.getMarker(child.currentMarkerId);
    if (!currentMarker) return null;

    const shift = this.storage.getShift(child.shiftId);
    if (!shift) return null;

    const shiftMembers = this.storage.getShiftMembers(child.shiftId);

    // تصفية المرشحين
    const candidates = shiftMembers.filter(m => {
      if (m.currentMarkerId) return false; // في مكان آخر
      if (m.id === child.id) return false; // نفس الشخص
      if (m.breakRemaining <= 0) return false; // لا رصيد له
      if (m.currentBreakId) return false; // في استراحة

      // التحقق من توافق الجنس مع المكان
      if (currentMarker.type === 'girls' && m.gender !== 'girl') return false;
      if (currentMarker.type === 'boys' && m.gender !== 'boy') return false;

      return true;
    });

    // ترتيب حسب الأكثر رصيداً
    candidates.sort((a, b) => b.breakRemaining - a.breakRemaining);

    return candidates[0] || null;
  }

  /**
   * البحث عن طلبات استراحة متأخرة (أكثر من ساعتين)
   */
  findOverdueBreakRequests() {
    const requests = this.storage.getPendingBreakRequests();
    const now = Date.now();
    const OVERDUE_THRESHOLD = 2 * 60 * 60 * 1000; // ساعتين

    return requests.filter(r => {
      const elapsed = now - r.requestedAt;
      return elapsed > OVERDUE_THRESHOLD;
    });
  }
}

// إنشاء نسخة عامة - يتم إنشاؤها بعد تحميل storage
let breakScheduler = null;
