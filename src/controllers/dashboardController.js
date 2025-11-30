const Attendance = require('../models/Attendance');
const User = require('../models/User');

const getDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getMonthRange = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  
  const nextMonth = parseInt(month) + 1;
  const nextMonthStr = nextMonth > 12 ? '01' : String(nextMonth).padStart(2, '0');
  const nextYear = nextMonth > 12 ? year + 1 : year;
  const endDate = `${nextYear}-${nextMonthStr}-01`;
  
  return { startDate, endDate };
};

const getLast7Days = () => {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    days.push(`${year}-${month}-${day}`);
  }
  return days;
};

const getEmployeeDashboard = async (req, res) => {
  try {
    const userId = req.user.userId;
    const today = getDateString();
    const { startDate, endDate } = getMonthRange();

    // Get today's status
    const todayAttendance = await Attendance.findOne({
      userId,
      date: today
    });

    // Get this month's summary
    const monthRecords = await Attendance.find({
      userId,
      date: {
        $gte: startDate,
        $lt: endDate
      }
    });

    const monthSummary = {
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      totalHours: 0
    };

    monthRecords.forEach(record => {
      if (record.status === 'present') monthSummary.present++;
      if (record.status === 'absent') monthSummary.absent++;
      if (record.status === 'late') monthSummary.late++;
      if (record.status === 'half-day') monthSummary.halfDay++;
      if (record.totalHours) monthSummary.totalHours += record.totalHours;
    });

    monthSummary.totalHours = Math.round(monthSummary.totalHours * 100) / 100;

    // Get recent 7 days
    const last7Days = getLast7Days();
    const recentRecords = await Attendance.find({
      userId,
      date: {
        $in: last7Days
      }
    }).sort({ date: -1 });

    res.status(200).json({
      todayStatus: todayAttendance || { message: 'No check-in today' },
      monthSummary,
      recentDays: recentRecords
    });
  } catch (error) {
    console.error('Get employee dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard' });
  }
};

const getManagerDashboard = async (req, res) => {
  try {
    const today = getDateString();
    const last7Days = getLast7Days();

    // Total employees
    const totalEmployees = await User.countDocuments({ role: 'employee' });

    // Today's attendance summary
    const todayRecords = await Attendance.find({ date: today }).populate('userId', 'name email employeeId department');

    const todayPresent = todayRecords.filter(a => a.status === 'present' || a.status === 'late').length;
    const todayAbsent = todayRecords.filter(a => a.status === 'absent').length;

    // Late arrivals today
    const lateArrivals = todayRecords
      .filter(a => a.status === 'late')
      .map(a => ({
        name: a.userId.name,
        email: a.userId.email,
        employeeId: a.userId.employeeId,
        department: a.userId.department,
        checkInTime: a.checkInTime
      }));

    // Weekly attendance trend (7 days)
    const weeklyTrend = [];
    for (const date of last7Days) {
      const dayRecords = await Attendance.find({ date });
      const present = dayRecords.filter(a => a.status === 'present' || a.status === 'late').length;
      const absent = dayRecords.filter(a => a.status === 'absent').length;
      const late = dayRecords.filter(a => a.status === 'late').length;

      weeklyTrend.push({
        date,
        present,
        absent,
        late
      });
    }

    // Department-wise summary
    const allRecords = await Attendance.find({
      date: {
        $gte: last7Days[0],
        $lte: today
      }
    }).populate('userId', 'department');

    const departmentSummary = {};

    allRecords.forEach(record => {
      const dept = record.userId?.department || 'Unknown';
      if (!departmentSummary[dept]) {
        departmentSummary[dept] = {
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0
        };
      }

      if (record.status === 'present') departmentSummary[dept].present++;
      if (record.status === 'absent') departmentSummary[dept].absent++;
      if (record.status === 'late') departmentSummary[dept].late++;
      if (record.status === 'half-day') departmentSummary[dept].halfDay++;
    });

    res.status(200).json({
      totalEmployees,
      todayStats: {
        present: todayPresent,
        absent: todayAbsent
      },
      lateArrivals,
      weeklyTrend,
      departmentSummary
    });
  } catch (error) {
    console.error('Get manager dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard' });
  }
};

module.exports = {
  getEmployeeDashboard,
  getManagerDashboard
};
