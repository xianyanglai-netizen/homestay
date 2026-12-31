// 全部文字都在这里：键: [中文, English]。{x} 会换成实际内容。
// 英文单复数用 {n|night|nights} 的写法。
export const TEXT = {
  appName: ['民宿账本', 'Homestay Book'], mainNav: ['主要功能', 'Main menu'],
  tab_today: ['今天', 'Today'], tab_rooms: ['房间', 'Rooms'], tab_guests: ['客人', 'Guests'], tab_money: ['账本', 'Money'], tab_settings: ['设置', 'Settings'],
  back: ['返回', 'Back'], close: ['关闭', 'Close'], save: ['保存', 'Save'], saved: ['已保存', 'Saved'], ok: ['知道了', 'OK'], no: ['不要', 'No, go back'],
  del: ['删除', 'Delete'], deleted: ['已移到回收站', 'Moved to Recently deleted'], delQ: ['删除「{x}」？', 'Delete “{x}”?'],
  delText: ['删除后可以在「设置 → 回收站」找回来。', 'You can put it back from Settings → Recently deleted.'],
  notFound: ['找不到这笔资料，可能已经删除了', 'Not found. It may have been deleted.'], showMore: ['显示更多', 'Show more'], start: ['开始', 'Start'],
  saveFailed: ['没有保存成功！请检查手机空间是否已满，然后再按一次保存。', 'Not saved! Check that the device is not out of storage, then save again.'],
  noteOpt: ['备注（可以不填）', 'Note (optional)'], note: ['备注', 'Note'], less: ['减少', 'Less'], more: ['增加', 'More'],

  // 今天
  welcome: ['欢迎！先加一间房', 'Welcome! Start by adding a room'], welcomeText: ['填上房间名称和价钱，就可以开始记订单和账目。', 'Enter a room name and price, then you can record bookings and money.'],
  addFirstRoom: ['加第一间房', 'Add the first room'], tryDemo: ['先看看示例', 'Try with sample data'], familyLogin: ['家人已经在用？登录', 'Family already using it? Sign in'],
  newBooking: ['新订单', 'New booking'], addCost: ['记支出', 'Add cost'], addIncome: ['记收入', 'Add income'],
  todoToday: ['今天要做的事', 'To do today'], nothingToday: ['今天没有要处理的事', 'Nothing to do today'],
  arrivesToday: ['今天入住，住 {n} 晚', 'Arrives today, {n} {n|night|nights}'], lateArrive: ['{n} 天前就该入住了', 'Was due {n} {n|day|days} ago'],
  leavesToday: ['今天退房', 'Leaves today'], lateLeave: ['{n} 天前就该退房了', 'Was due to leave {n} {n|day|days} ago'], commaOwes: ['，还差 {m}', ', owes {m}'],
  checkIn: ['办理入住', 'Check in'], checkOut: ['办理退房', 'Check out'], checkedIn: ['已入住', 'Checked in'], checkedOut: ['已退房，房间改成待打扫', 'Checked out. Room marked for cleaning'],
  needsCleaning: ['客人走了，要打扫', 'Guest left, needs cleaning'], cleaned: ['打扫好了', 'Cleaned'], cleanedOk: ['房间可以住人了', 'Room is ready'],
  stillOwes: ['还差 {m} 没收', '{m} not received yet'], takePay: ['收款', 'Record payment'],
  roomsNow: ['房间现在的情况', 'Rooms right now'], monthSoFar: ['{m}到现在', '{m} so far'],
  clashTitle: ['{room} 订重复了', '{room} is double-booked'], clashText: ['{a} 和 {b} 在 {day} 都订了这间房。请改其中一张订单。', '{a} and {b} both have this room on {day}. Change one of the bookings.'],
  notSignedIn: ['还没登录云端', 'Not signed in to the cloud'], onlyHere: ['现在的资料只存在这台设备。登录后会自动备份，家人也看得到。', 'Your data is only on this device. Sign in to back it up and share it with family.'], goSignIn: ['去登录', 'Sign in'],
  backupDue: ['该备份了', 'Time for a backup'], backupDueText: ['资料目前只存在这台设备。每星期存一份备份文件比较安心。', 'Your data is only on this device. Save a backup file every week.'], goBackup: ['去备份', 'Back up'],

  // 房间
  st_vacant: ['空房', 'Vacant'], st_occupied: ['有客人', 'Occupied'], st_cleaning: ['待打扫', 'To clean'], st_repair: ['维修中', 'Under repair'],
  size_large: ['大房', 'Large'], size_small: ['小房', 'Small'], untilDay: ['{name}，住到 {day}', '{name}, until {day}'], arrivingToday: ['{name} 今天会到', '{name} arrives today'], nextOn: ['{day} 有客人', 'Next guest {day}'],
  calendar: ['日历', 'Calendar'], orders: ['订单', 'Bookings'], prices: ['价钱', 'Prices'], noRooms: ['还没有房间', 'No rooms yet'], addRoom: ['加房间', 'Add room'],
  earlier: ['前一周', 'Earlier'], later: ['后一周', 'Later'], today: ['今天', 'Today'], calHint: ['按空格可以直接订房，按色块看订单。左右滑动看更多天。', 'Tap an empty square to book, or a bar to open the booking. Swipe sideways for more days.'], bookThis: ['订 {room}，{day}', 'Book {room}, {day}'],
  bs_booked: ['已预订', 'Booked'], bs_staying: ['住着', 'Staying'], bs_done: ['已退房', 'Checked out'], bs_cancelled: ['已取消', 'Cancelled'],
  nNights: ['{n} 晚', '{n} {n|night|nights}'], owes: ['差 {m}', 'owes {m}'], upcoming: ['接下来的订单', 'Current and upcoming'], noUpcoming: ['没有接下来的订单', 'No upcoming bookings'], past: ['以前的订单', 'Past bookings'],
  priceOrder: ['算价钱的顺序：先看节日价，再看周末价，都没有就用平日价。好友价不分日子。每张订单还可以自己改。', 'Holiday price is used first, then weekend, then normal. Friend price ignores the date. You can still change the price on each booking.'],
  roomPrices: ['每晚房价', 'Price per night'], room: ['房间', 'Room'], p_normal: ['平日价', 'Normal'], p_weekend: ['周末价', 'Weekend'], p_friend: ['好友价', 'Friend'], weekendIs: ['周末价用在这些晚上：{days}（可以在设置里改）', 'Weekend price applies on: {days} (change in Settings)'],
  holidayPrices: ['节日价', 'Holiday prices'], addHoliday: ['加节日价', 'Add holiday price'], editHoliday: ['改节日价', 'Edit holiday price'], holidayName: ['节日名称', 'Holiday name'], holidayEg: ['例如：农历新年', 'e.g. Chinese New Year'], needName: ['请填名称', 'Enter a name'],
  firstNight: ['第一晚', 'First night'], lastNight: ['最后一晚', 'Last night'], endBeforeStart: ['最后一晚不能早过第一晚', 'Last night cannot be before the first'], largePerNight: ['大房每晚', 'Large, per night'], smallPerNight: ['小房每晚', 'Small, per night'], needOnePrice: ['至少填一个价钱', 'Enter at least one price'], holidayHint: ['没填的那种房照平时价钱算。', 'Leave one blank to keep its usual price.'],
  changeStatus: ['改房间状态', 'Change room status'], bookRoom: ['订这间房', 'Book this room'], roomType: ['客房类型', 'Room type'], editRoom: ['改房间资料和价钱', 'Edit room and prices'],
  roomName: ['房间名称', 'Room name'], roomNameEg: ['例如：兰花房、101', 'e.g. Orchid, 101'], needRoomName: ['请填房间名称', 'Enter a room name'], sameRoomName: ['已经有同名的房间', 'Another room has this name'], needPrice: ['请填平日价', 'Enter the normal price'], badMoney: ['请填正确的金额，例如 150', 'Enter a valid amount, e.g. 150'],
  p_normalNight: ['平日价（每晚）', 'Normal price per night'], p_weekendNight: ['周末价（每晚）', 'Weekend price per night'], p_friendNight: ['好友价（每晚）', 'Friend price per night'], blankSame: ['不填就跟平日价一样', 'Leave blank to use the normal price'], blankNoFriend: ['不填就没有好友价', 'Leave blank if there is none'],
  delRoom: ['删除房间', 'Delete room'], delRoomText: ['以前的订单和账目都会保留。', 'Past bookings and money records are kept.'], cantDelRoom: ['现在还不能删除', 'Cannot delete yet'], cantDelRoomText: ['这间房还有没完成的订单。请先改掉或取消那些订单。', 'This room still has open bookings. Change or cancel them first.'],

  // 订单
  booking: ['订单', 'Booking'], q_when: ['哪几天住？', 'Which days?'], q_room: ['住哪间房？', 'Which room?'], q_guest: ['谁来住？', 'Who is staying?'], q_price: ['收多少钱？', 'What price?'],
  checkInDay: ['入住', 'Check-in'], checkOutDay: ['退房', 'Check-out'], howLong: ['住几晚', 'Nights'], leavesOn: ['{day} 退房', 'Leaves {day}'],
  needRoom: ['请选一间房', 'Choose a room'], roomTaken: ['这几天这间房已经有人订了', 'This room is already booked on those days'], roomTakenText: ['请先改日期或换房间。', 'Change the dates or the room first.'], takenBy: ['{name} 已订', 'Taken: {name}'],
  guest: ['客人', 'Guest'], guestName: ['客人名字', 'Guest name'], guestSearchHint: ['打名字或电话', 'Name or phone'], needGuest: ['请填客人名字', 'Enter the guest name'], cameBefore: ['来过的客人', 'Been here before'], changeGuest: ['换一位', 'Change'], phoneOpt: ['电话（可以不填）', 'Phone (optional)'], noPhone: ['没有电话', 'No phone'], noName: ['没有名字', 'No name'],
  m_normal: ['正常价', 'Usual'], m_friend: ['好友价', 'Friend'], m_custom: ['自己定', 'Custom'], r_normal: ['平日价', 'Normal'], r_weekend: ['周末价', 'Weekend'], r_friend: ['好友价', 'Friend price'],
  perNight: ['每晚', 'Per night'], totalFor: ['{n} 晚一共', 'Total for {n} {n|night|nights}'], noFriendPrice: ['这间房还没设好友价，先用平时的价钱。', 'This room has no friend price, so the usual price is used.'], pickRoomFirst: ['选好房间就会自动算价钱', 'Choose a room to see the price'],
  paidNow: ['已经收了多少（订金或全部）', 'Received so far (deposit or full)'], paidNowHint: ['还没收钱就留空', 'Leave blank if nothing yet'], depositTooBig: ['比总价还多，请检查', 'More than the total. Please check'],
  total: ['总价', 'Total'], saveBooking: ['保存订单', 'Save booking'], bookingSaved: ['订单已保存', 'Booking saved'], draftBack: ['上次没填完的内容还在', 'Your unfinished booking is still here'], startOver: ['清空重填', 'Start over'],
  call: ['打电话 {p}', 'Call {p}'], callShort: ['打电话', 'Call'], money: ['钱', 'Money'], received: ['已收', 'Received'], unpaid: ['还差', 'Still owed'], overpaid: ['多收了', 'Overpaid'], allPaid: ['已经收齐', 'Fully paid'], payment: ['收款', 'Payment'], refund: ['退款', 'Refund'],
  gotHowMuch: ['收到多少', 'Amount received'], gotWhen: ['哪一天收到', 'Date received'], paySaved: ['已记下收款 {m}', 'Recorded {m}'], moreThanDue: ['比还差的多', 'More than what is owed'], moreThanDueText: ['您填了 {a}，但只差 {b}。', 'You entered {a}, but only {b} is owed.'], saveAnyway: ['没错，照样保存', 'Correct, save it'],
  owesOnLeave: ['{name} 还差 {m}', '{name} still owes {m}'], gotItNow: ['现在收到了吗？', 'Did you receive it now?'], gotAll: ['收到了，记下 {m}', 'Yes, record {m}'], notYetLeave: ['还没收，先退房', 'Not yet, check out anyway'],
  leaveQ: ['{name} 退房？', 'Check out {name}?'], leaveText: ['房间会改成「待打扫」。', 'The room will be marked for cleaning.'], leaveEarly: ['原本住到 {day}。现在退房，后面的日子会空出来，总价不变。', 'Booked until {day}. Checking out now frees the remaining nights. The total stays the same.'],
  changeSomething: ['要改东西', 'Make a change'], editBooking: ['改订单', 'Edit booking'], fixStatus: ['按错了，改状态', 'Fix the status'], fixStatusHint: ['这里只改状态，不会动到钱。', 'This only changes the status, not the money.'],
  cancelBooking: ['取消订单', 'Cancel booking'], cancelQ: ['取消这张订单？', 'Cancel this booking?'], cancelText: ['房间会空出来，订单会留在记录里。', 'The room is freed. The booking stays in the records.'], cancelled: ['订单已取消', 'Booking cancelled'],
  refundText: ['已经收了 {m}。要退多少给客人？', '{m} was received. How much will you refund?'], refundHowMuch: ['退多少', 'Refund amount'], refundHint: ['不退就填 0', 'Enter 0 for no refund'], refundTooBig: ['最多只能退 {m}', 'You can refund up to {m}'],
  delBooking: ['删除订单（记错了才用）', 'Delete booking (only if entered by mistake)'], delBookingQ: ['删除这张订单？', 'Delete this booking?'], delBookingText: ['连同 {n} 笔收款记录一起移到回收站。客人不来了请用「取消订单」。', 'This also moves {n} payment {n|record|records} to Recently deleted. If the guest is not coming, use Cancel booking.'],

  // 客人
  searchGuest: ['找名字或电话', 'Search name or phone'], addGuest: ['加客人', 'Add guest'], noGuests: ['还没有客人', 'No guests yet'], noGuestsText: ['记订单的时候，客人会自动加进来。', 'Guests are added automatically when you make a booking.'], noMatch: ['找不到「{q}」', 'No match for “{q}”'],
  friend: ['好友', 'Friend'], nTimes: ['{n} 次', '{n} {n|stay|stays}'], lastCame: ['最近 {day}', 'Last {day}'], phone: ['电话', 'Phone'], from: ['从哪里来', 'From'], fromOpt: ['从哪里来（可以不填）', 'From (optional)'], fromEg: ['例如：槟城', 'e.g. Penang'], stays: ['住过', 'Stays'], totalReceived: ['一共收过', 'Total received'], friendYes: ['订房自动用好友价', 'Gets the friend price'],
  bookForGuest: ['帮他订房', 'New booking'], history: ['以前的订单', 'Booking history'], noHistory: ['还没有订单', 'No bookings yet'], editGuest: ['改客人资料', 'Edit guest'], samePhone: ['「{name}」也是这个电话', '“{name}” has the same phone'], friendTick: ['是好友，订房自动用好友价', 'Friend: use the friend price automatically'],
  delGuest: ['删除客人', 'Delete guest'], delGuestText: ['以前的订单和账目都会保留。', 'Past bookings and money records are kept.'], cantDelGuest: ['现在还不能删除', 'Cannot delete yet'], cantDelGuestText: ['这位客人还有没完成的订单。', 'This guest still has open bookings.'],

  // 账本
  overview: ['总览', 'Overview'], entries: ['明细', 'Records'], report: ['报表', 'Report'], tax: ['报税', 'Tax'], income: ['收入', 'Income'], cost: ['支出', 'Costs'], profit: ['净赚', 'Profit'], loss: ['亏', 'Loss'],
  profitMonth: ['这个月净赚', 'Profit this month'], lossMonth: ['这个月亏', 'Loss this month'], sameAsLast: ['跟上个月一样', 'Same as last month'], betterThanLast: ['比上个月多 {m}', '{m} better than last month'], worseThanLast: ['比上个月少 {m}', '{m} less than last month'],
  occupancy: ['入住率', 'Occupancy'], owedTotal: ['客人一共还差 {m} 没收', 'Guests still owe {m} in total'], sixMonths: ['六个月的收入和支出', 'Six months of income and costs'], whereSpent: ['钱花在哪里', 'Where the money went'], whichRoom: ['哪间房赚得多', 'Income by room'], noCostMonth: ['这个月还没有支出', 'No costs this month'], noIncomeMonth: ['这个月还没有房费收入', 'No room income this month'], noRoom: ['没有指定房间', 'No room'],
  prevMonth: ['上个月', 'Previous month'], nextMonth: ['下个月', 'Next month'], prevYear: ['前一年', 'Previous year'], nextYear: ['后一年', 'Next year'], noEntries: ['这个月还没有记录', 'No records this month'],
  c_room: ['房费', 'Room fee'], c_otherIncome: ['其他收入', 'Other income'], c_utilities: ['水电', 'Water & power'], c_cleaning: ['清洁洗衣', 'Cleaning & laundry'], c_supplies: ['日用品', 'Supplies'], c_repair: ['维修', 'Repairs'], c_internet: ['网络电视', 'Internet & TV'], c_furniture: ['家具电器', 'Furniture & appliances'], c_wages: ['人工', 'Wages'], c_platform: ['平台佣金和广告', 'Booking fees & ads'], c_rent: ['租金和贷款', 'Rent & loan'], c_insurance: ['保险和门牌税', 'Insurance & assessment'], c_other: ['其他', 'Other'], c_tax: ['所得税', 'Income tax'],
  howMuch: ['多少钱', 'Amount'], whatFor: ['是什么钱', 'What is it for'], needCat: ['请选一种', 'Choose one'], whichDay: ['哪一天', 'Date'], savedMoney: ['已记下 {m}', 'Recorded {m}'], editEntry: ['改这笔账', 'Edit record'], seeBooking: ['看订单', 'Open booking'], delEntryQ: ['删除这笔账？', 'Delete this record?'], delLinkedText: ['这是订单的收款，删除后订单会变成没收到这笔钱。可以在回收站找回来。', 'This payment belongs to a booking. The booking will show it as not received. You can put it back later.'],
  totalIncome: ['总收入', 'Total income'], totalCost: ['总支出', 'Total costs'], taxPaidLine: ['另外：已缴所得税（不算进支出）', 'Separately: income tax paid (not counted as a cost)'], cashBasis: ['按实际收到钱、付出钱的日期计算。', 'Based on the dates money was actually received or paid.'], printPdf: ['打印或存成 PDF', 'Print or save PDF'], exportExcel: ['导出 Excel', 'Export to Excel'], fileReport: ['民宿报表', 'homestay-report'], date: ['日期', 'Date'], kind: ['收支', 'Type'], item: ['项目', 'Item'], amount: ['金额', 'Amount'],
  reportBy: ['报表期间', 'Period'], byMonth: ['按月', 'Monthly'], byYear: ['按年', 'Yearly'], yearN: ['{y}年', '{y}'],
  taxIntro: ['每年报税时，把这一页打印出来或交给会计就可以了。平时不用理它，记好收入和支出就行。', 'At tax time, print this page or give it to your accountant. The rest of the year, just keep recording income and costs.'], taxTitle: ['{y} 年收支总结（报税用）', '{y} summary for tax'],
  taxPaid: ['这一年缴过的税', 'Tax paid this year'], noTaxPaid: ['没有记录', 'None recorded'], addTaxPaid: ['记下缴了税', 'Record tax paid'], taxTips: ['马来西亚报税小提醒', 'Malaysian tax notes'],
  tip_declare: ['出租房间赚的钱要报所得税。算「非商业收入」用 BE 表格（4月30日前），算「商业收入」用 B 表格（6月30日前）。', 'Money from letting rooms is taxable income. Form BE (by 30 April) if it is non-business income, Form B (by 30 June) if it is business income.'],
  tip_keep: ['单据和收据要保留 7 年。', 'Keep bills and receipts for 7 years.'], tip_ttx: ['外国客人的旅游税每间每晚 RM 10。只有 4 间房或以下、客人直接跟您订的，不用收；通过 Agoda 这类订房网站订的不在豁免内，请看网站的说明。', 'Tourism tax is RM 10 per room per night for foreign guests. You are exempt with 4 rooms or fewer when guests book directly. That exemption does not cover bookings made through sites like Agoda, so check the site’s rules.'],
  tip_ttx5: ['您现在有 {n} 间房，请问关税局需不需要登记。', 'You have {n} rooms, so ask Customs whether you must register.'], tip_ask: ['这些是 2026 年 12 月查到的资料，只供参考。以税务局（LHDN）和关税局的说法为准。', 'Checked in December 2026, for reference only. LHDN and Customs have the final word.'],

  // 设置
  looks: ['外观和语言', 'Look and language'], theme: ['背景颜色', 'Background'], white: ['白', 'White'], black: ['黑', 'Black'], followSystem: ['跟随系统', 'System'], textSize: ['字体大小', 'Text size'], sizeN: ['标准', 'Normal'], sizeL: ['大', 'Large'], sizeXL: ['特大', 'Largest'], looksHint: ['这几项只影响这台设备，家人可以各选各的。', 'These only affect this device. Each person can choose their own.'],
  dataSafe: ['资料安全', 'Your data'], cloud: ['云端同步', 'Cloud sync'], backup: ['备份与还原', 'Backup and restore'], trash: ['回收站', 'Recently deleted'], trashSub: ['删错了可以找回来', 'Put back things deleted by mistake'], lastBackup: ['上次存备份文件：{d}', 'Last backup file: {d}'], neverBackup: ['还没存过备份文件', 'No backup file saved yet'],
  homestay: ['民宿资料', 'Homestay'], homestayName: ['民宿名称', 'Homestay name'], homestayNameHint: ['会显示在报表上', 'Shown on reports'], weekendNights: ['哪几晚算周末价', 'Weekend price nights'], weekendHint: ['只影响以后新算的价钱，旧订单不变。', 'Only affects new prices. Existing bookings do not change.'],
  install: ['装到桌面', 'Install on this device'], installed: ['已经装好了', 'Installed'], installNow: ['现在安装', 'Install now'], ios1: ['用 Safari 打开这个网页，按「分享」按钮（方框加向上箭头）。', 'Open this page in Safari and tap Share (the square with an up arrow).'], ios2: ['往下滑，按「添加到主屏幕」，再按「添加」。', 'Scroll down, tap Add to Home Screen, then Add.'], ios3: ['以后都从桌面图标打开，并在那里登录。', 'From now on open it from the Home Screen icon, and sign in there.'],
  and1: ['用 Chrome 打开这个网页，按右上角三个点。', 'Open this page in Chrome and tap the three dots at the top right.'], and2: ['按「安装应用」或「添加到主屏幕」。', 'Tap Install app or Add to Home screen.'], win1: ['用 Edge 或 Chrome 打开这个网页。', 'Open this page in Edge or Chrome.'], win2: ['按网址栏右边的「安装」图标。', 'Click the Install icon at the right of the address bar.'],
  s_off: ['已存在这台设备', 'Saved on this device'], s_syncing: ['正在同步', 'Syncing'], s_pending: ['还有 {n} 笔在上传', '{n} waiting to upload'], s_ok: ['已同步到云端', 'Synced to cloud'], s_offline: ['没有网络，已先存在本机', 'Offline, saved on this device'], s_error: ['同步出错，按这里看', 'Sync problem, tap to see'], s_signedOut: ['还没登录云端', 'Not signed in'],
  cloudOff: ['还没设置云端', 'Cloud not set up'], cloudOffText: ['资料目前只存在这台设备。要让几台设备共用同一份资料，请照 README 的「第 2 步」设置一次。', 'Data is only on this device. To share it between devices, follow step 2 in the README once.'], demoNoCloud: ['示例模式不会连到云端。', 'Sample mode does not use the cloud.'],
  loginText: ['全家用同一个账号登录，看到的资料就是一样的。每台设备只需要登录一次。', 'Everyone signs in with the same family account and sees the same data. You only sign in once per device.'], email: ['电邮', 'Email'], password: ['密码', 'Password'], signIn: ['登录', 'Sign in'], signedIn: ['登录成功，正在同步', 'Signed in. Syncing now'], needLogin: ['请填电邮和密码', 'Enter the email and password'],
  e_network: ['连不上网络，请检查后再试', 'No connection. Check it and try again'], e_many: ['试太多次了，请过几分钟再试', 'Too many tries. Wait a few minutes'], e_wrong: ['电邮或密码不对', 'Wrong email or password'], e_config: ['云端设置有问题（{c}），请检查 config.js 和 README 第 2 步', 'Cloud setup problem ({c}). Check config.js and README step 2'], e_other: ['这台设备之前用别的账号登录过。为了不让资料混在一起，请用原来的账号。', 'This device belongs to another account. Use the original account so the data does not get mixed.'],
  e_perm: ['云端拒绝存取。请检查 firestore.rules 有没有贴到 Firebase 并按「发布」。资料已安全存在本机。', 'The cloud refused access. Check that firestore.rules was pasted into Firebase and published. Your data is safe on this device.'], e_nodb: ['云端数据库还没建立。请照 README 第 2 步建立 Firestore。资料已安全存在本机。', 'The cloud database does not exist yet. Create Firestore as in README step 2. Your data is safe on this device.'], e_quota: ['今天的免费额度用完了，明天会自动继续。资料已安全存在本机。', 'Today’s free quota is used up. Sync continues tomorrow. Your data is safe on this device.'], e_sync: ['同步遇到问题（{c}），会自动再试。资料已安全存在本机。', 'Sync problem ({c}). It will retry by itself. Your data is safe on this device.'],
  account: ['账号', 'Account'], waitingUp: ['等待上传', 'Waiting to upload'], nItems: ['{n} 笔', '{n} {n|item|items}'], lastSync: ['上次同步', 'Last synced'], syncNow: ['现在同步', 'Sync now'], fullCheck: ['从头核对一次', 'Check everything again'], fullCheckText: ['会把本机和云端全部资料重新比对一次，以较新的为准。觉得两台设备资料不一样时才需要用。', 'Compares all data on this device with the cloud and keeps the newer version. Only needed if two devices show different data.'],
  signOut: ['退出登录', 'Sign out'], signOutQ: ['退出登录？', 'Sign out?'], signOutText: ['资料会留在这台设备，但不再同步。', 'Data stays on this device but stops syncing.'], signOutPending: ['还有 {n} 笔没上传！退出后家人看不到这些，除非您再登录。', '{n} {n|item has|items have} not been uploaded! Family will not see them until you sign in again.'],
  backupFile: ['备份文件', 'Backup file'], backupText: ['把全部资料存成一个文件，可以放到电脑、U 盘或 Google Drive。里面有客人电话，请不要乱传。', 'Saves everything to one file. Keep it on a computer, USB drive or Google Drive. It contains guest phone numbers, so keep it private.'], makeBackup: ['存一份备份', 'Save a backup'], fromFile: ['用备份文件还原', 'Restore from a file'], backupDone: ['备份文件已存好', 'Backup file saved'], fileBackup: ['民宿备份', 'homestay-backup'],
  autoSnaps: ['自动存档', 'Automatic copies'], autoSnapsText: ['每天第一次打开时，这台设备会自动留一份，保留最近 14 份。', 'This device keeps a copy the first time you open the app each day, for the last 14 copies.'], goBackTo: ['还原', 'Restore'], noSnaps: ['还没有存档', 'No copies yet'],
  restoreQ: ['还原到 {d}？', 'Restore to {d}?'], restoreText: ['备份里有 {n} 笔资料，会盖过现在的内容。备份之后新加的资料不会消失。还原前会先自动存一份现在的资料。', 'The backup has {n} {n|record|records}, which replace the current versions. Anything added since then is kept. A copy of the current data is saved first.'], restoreYes: ['还原', 'Restore'], restored: ['还原好了，改回了 {n} 笔', 'Restored. {n} {n|record|records} changed'],
  e_notBackup: ['这不是民宿账本的备份文件', 'This is not a homestay backup file'], e_newerBackup: ['这个备份来自较新的版本，请先更新 app', 'This backup is from a newer version. Update the app first'], e_damagedBackup: ['这个备份文件已损坏，没有改动任何资料', 'This backup file is damaged. Nothing was changed'],
  trashEmpty: ['回收站是空的', 'Nothing here'], trashText: ['删掉的资料会一直留在这里，不会自动清除。', 'Deleted records stay here. They are never removed automatically.'], deletedAt: ['{d} 删除', 'deleted {d}'], putBack: ['找回来', 'Put back'], putBackDone: ['已经找回来了', 'Put back'],
  ty_room: ['房间', 'Room'], ty_guest: ['客人', 'Guest'], ty_booking: ['订单', 'Booking'], ty_entry: ['账目', 'Money record'], ty_holiday: ['节日价', 'Holiday price'],
  demoTag: ['示例', 'Sample'], demoTitle: ['示例模式，资料不会保存', 'Sample data. Nothing is saved'], leaveDemo: ['开始用真的', 'Start for real'], newVersion: ['有新版本', 'A new version is ready'], updateNow: ['更新', 'Update'],
};
export const translator = (lang) => {
  const i = lang === 'en' ? 1 : 0;
  return (key, v = {}) => {
    const s = TEXT[key]?.[i];
    if (s == null) { console.warn('missing text', key); return key; }
    return s.replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (_, k, one, many) => (Number(v[k]) === 1 ? one : many)).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  };
};
