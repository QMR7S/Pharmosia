// The official bot speaks the reader's language. Bot texts are written in Arabic; for a reader whose language is English
// every outgoing Bot API call (text, captions, button labels, toasts) passes through this phrase table before it is sent.
// The language: the linked account's language (the same one the app, the website and the Mini App set), otherwise the
// choice made in the bot (bot_prefs), otherwise Telegram's own language. One pass, longest phrase first, so nothing is
// translated twice; anything not in the table (course titles, names, comments) is left exactly as written.
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const PAIRS=[
 // welcome, help, linking
 ['أهلاً بك في فارموسيا','Welcome to Pharmosia'],['👋 أهلاً بك في','👋 Welcome to'],['أهلاً بك في','Welcome to'],
 ['لتظهر لك لوحتك هنا (كورساتك، إشعاراتك، ملفك) اربط حسابك:','To see your dashboard here (your courses, notifications and profile), link your account:'],
 ['حسابي ← الحسابات المرتبطة ← تيليجرام','My account → Linked accounts → Telegram'],['داخل التطبيق.','in the app.'],
 ['👑 حساب تيليجرام هذا من حسابات المالك. اربطه بحساب المالك في التطبيق لتظهر لك بقية اللوحات.','👑 This Telegram account is one of the owner’s. Link it to the owner account in the app to see the other dashboards.'],
 ['بوت فارموسيا الرسمي','The official Pharmosia bot'],['أربط حسابك من داخل التطبيق:','Link your account from the app:'],
 ['بعد الربط تصلك هنا رموز التحقق وتنبيهات حسابك ولوحتك.','Once linked, your verification codes, account alerts and dashboard arrive here.'],
 ['/menu لوحتي','/menu My dashboard'],['/courses كورساتي','/courses My courses'],['/me ملفي','/me My profile'],['/teacher لوحة الأستاذ','/teacher Instructor dashboard'],['/status حالة الربط','/status Link status'],['/unlink فصل الحساب','/unlink Unlink account'],
 ['الدعم: @Farmosia','Support: @Farmosia'],['حسابك مرتبط بـ','Your account is linked to'],
 ['⏳ انتهت صلاحية رابط الربط أو استُخدم من قبل.','⏳ This link has expired or was already used.'],['ارجع إلى التطبيق واضغط «ربط تيليجرام» مرة أخرى.','Go back to the app and tap “Link Telegram” again.'],
 ['⚠️ حسابك في تيليجرام مرتبط بحساب آخر في فارموسيا.','⚠️ Your Telegram is linked to another Pharmosia account.'],['أرسل /unlink لفصله أولاً، ثم أعد المحاولة من التطبيق.','Send /unlink first, then try again from the app.'],
 ['⏳ هذا الرابط استُخدم للتو. ارجع إلى التطبيق.','⏳ This link was just used. Go back to the app.'],['تم ربط حسابك','Your account is linked'],
 ['ستصلك هنا رموز التحقق وتنبيهات حسابك، ولوحتك: /menu','Your verification codes, account alerts and your dashboard arrive here: /menu'],
 ['يمكنك فصل الربط في أي وقت من التطبيق أو بـ /unlink.','You can unlink at any time from the app or with /unlink.'],
 ['🔗 مرتبط بـ','🔗 Linked to'],['</b> منذ ','</b> since '],['غير مرتبط بعد. اربطه من التطبيق: حسابي ← الحسابات المرتبطة.','Not linked yet. Link it in the app: My account → Linked accounts.'],
 ['لا يوجد حساب مرتبط.','No linked account.'],['تم فصل حسابك عن تيليجرام. لن تصلك رموز أو تنبيهات هنا بعد الآن.','Your account is unlinked from Telegram. Codes and alerts will no longer arrive here.'],
 ['تم فصل حسابك في فارموسيا عن تيليجرام من داخل التطبيق.','Your Pharmosia account was unlinked from Telegram in the app.'],
 ['رمز فارموسيا','Pharmosia code'],['تأكيد ربط حسابك','confirming your account link'],['استعادة الدخول إلى حسابك','recovering access to your account'],['تأكيد إجراء حساس','confirming a sensitive action'],
 ['. صالح ١٠ دقائق ولمرة واحدة.','. Valid for 10 minutes, once.'],['لا تشاركه مع أي أحد، ولن نطلبه منك أبداً في رسالة.','Never share it; we will never ask for it in a message.'],
 ['طلب تسجيل دخول إلى فارموسيا','Sign-in request to Pharmosia'],['الحساب:','Account:'],['الجهاز:','Device:'],['متصفح','Browser'],
 ['اضغط «نعم» فقط إذا كنت أنت من يحاول الدخول الآن.','Tap “Yes” only if you are the one signing in right now.'],['✅ نعم، سجّل دخولي','✅ Yes, sign me in'],['✖️ ليس أنا','✖️ Not me'],
 ['✖️ رفضت طلب الدخول. لم يُسجَّل دخول أي جهاز.','✖️ You declined the sign-in. No device was signed in.'],['إن تكرر هذا ولم تكن أنت، راسل @Farmosia.','If this happens again and it wasn’t you, message @Farmosia.'],
 ['⏳ انتهت صلاحية هذا الطلب. ابدأ من جديد من فارموسيا.','⏳ This request has expired. Start again from Pharmosia.'],['تم تأكيد الدخول','Sign-in confirmed'],['ارجع إلى المتصفح، سيُكمل الدخول تلقائياً.','Go back to the browser; sign-in completes by itself.'],
 ['. ارجع إلى المتصفح، سيُكمل الدخول تلقائياً.','. Go back to the browser; sign-in completes by itself.'],['ارجع الآن إلى المتصفح أو التطبيق، سيُكمل الدخول تلقائياً.','Now go back to the browser or the app; sign-in completes by itself.'],
 ['⏳ انتهت صلاحية طلب الدخول أو استُخدم.','⏳ The sign-in request has expired or was used.'],['ارجع إلى فارموسيا واضغط «المتابعة عبر تيليجرام» من جديد.','Go back to Pharmosia and tap “Continue with Telegram” again.'],
 ['انتهت صلاحية الطلب','The request has expired'],['تم التأكيد','Confirmed'],['تم الرفض','Declined'],
 ['✅ لديك حساب مسبقاً:','✅ You already have an account:'],['✅ <b>تم إنشاء حسابك في فارموسيا','✅ <b>Your Pharmosia account is created'],['تم إنشاء حسابك في فارموسيا','Your Pharmosia account is created'],['الرقم: +964','Number: +964'],
 ['ستصلك هنا رموز التحقق وتنبيهات حسابك.','Your verification codes and account alerts arrive here.'],
 ['لإنشاء حسابك برقم هاتفك اضغط الزر في الأسفل «📱 مشاركة رقم هاتفي».','To create your account with your phone number, tap the button below “📱 Share my phone number”.'],
 ['📱 مشاركة رقم هاتفي','📱 Share my phone number'],['اضغط مشاركة رقم هاتفي','Tap Share my phone number'],['نستخدم الرقم لحسابك فقط، ولا يظهر للأساتذة أو الطلاب.','We use the number for your account only; instructors and students never see it.'],
 ['شارك رقمك أنت عبر زر «📱 مشاركة رقم هاتفي» فقط.','Share your own number with the “📱 Share my phone number” button only.'],
 ['⏳ انتهت مهلة إنشاء الحساب. ارجع إلى فارموسيا وابدأ من جديد.','⏳ Account creation timed out. Go back to Pharmosia and start again.'],
 ['التسجيل الجديد متوقف مؤقتاً، ولا يوجد حساب مرتبط بتيليجرام هذا.','New sign-ups are paused, and no account is linked to this Telegram.'],['التسجيل الجديد متوقف مؤقتاً. الدعم: @Farmosia','New sign-ups are paused. Support: @Farmosia'],
 ['إن كان لديك حساب عبر Google فادخل به ثم اربط تيليجرام من «حسابي». الدعم: @Farmosia','If you have a Google account, sign in with it and link Telegram from “My account”. Support: @Farmosia'],
 ['تعذّر إنشاء الحساب الآن. حاول مرة أخرى من التطبيق، أو راسل @Farmosia.','Couldn’t create the account now. Try again from the app, or message @Farmosia.'],
 ['اضغط الزر لفتحه، أو افتح التطبيق مباشرة.','Tap the button to open it, or open the app directly.'],['الحساب والدخول ورموز التحقق عبر البوت الرسمي @','Account, sign-in and verification codes via the official bot @'],['البوت الرسمي @','the official bot @'],
 ['طالب فارموسيا','Pharmosia student'],
 // home & student
 ['🏠 <b>لوحتك في فارموسيا','🏠 <b>Your Pharmosia dashboard'],['لوحتك في فارموسيا','Your Pharmosia dashboard'],['لوحتي في فارموسيا','My Pharmosia dashboard'],
 ['📚 كورساتك الفعّالة:','📚 Your active courses:'],['🔔 إشعارات هذا الأسبوع:','🔔 Notifications this week:'],
 ['📚 كورساتي','📚 My courses'],['🔔 الإشعارات','🔔 Notifications'],['👤 ملفي','👤 My profile'],['🔎 تصفّح الكورسات','🔎 Browse courses'],['🧑‍🏫 لوحة الأستاذ','🧑‍🏫 Instructor dashboard'],['👑 لوحة المالك','👑 Owner dashboard'],
 ['🚀 افتح فارموسيا','🚀 Open Pharmosia'],['افتح فارموسيا','Open Pharmosia'],['↩️ رجوع','↩️ Back'],['🏠 لوحتي','🏠 My dashboard'],['🌐 English','🌐 English'],['🌐 العربية','🌐 العربية'],
 ['لا توجد اشتراكات فعّالة بعد.','No active subscriptions yet.'],['تصفّح الكورسات، واشترك من صفحة الكورس في التطبيق.','Browse courses and subscribe from the course page in the app.'],['اختر كورساً:','Choose a course:'],
 ['هذا الكورس غير متاح الآن.','This course isn’t available now.'],['📈 تقدّمك:','📈 Your progress:'],['اشتراك بلا حدود','Unlimited subscription'],['🔒 لست مشتركاً في هذا الكورس.','🔒 You aren’t subscribed to this course.'],
 ['🎬 المحاضرات','🎬 Lectures'],['📖 صفحة الكورس','📖 Course page'],['📢 قناة الكورس','📢 Course channel'],['💬 راسل الأستاذ','💬 Message the instructor'],['🟢 واتساب الأستاذ','🟢 Instructor’s WhatsApp'],['📣 قناة الأستاذ','📣 Instructor’s channel'],
 ['🎬 لا توجد محاضرات متاحة لك في هذا الكورس.','🎬 No lectures available to you in this course.'],['اضغط محاضرة فيها فيديو لتصلك رابط تشغيل خاص بك (٤ ساعات).','Tap a lecture with a video to get your own playback link (4 hours).'],
 ['🔒 هذه المحاضرة غير متاحة لحسابك.','🔒 This lecture isn’t available to your account.'],['رابط خاص بحسابك، صالح ٤ ساعات. لا تشاركه.','A link for your account only, valid 4 hours. Don’t share it.'],['▶️ تشغيل المحاضرة','▶️ Play the lecture'],['🎬 بقية المحاضرات','🎬 More lectures'],['جارٍ تجهيز الرابط…','Preparing your link…'],
 ['آخر الإشعارات','Latest notifications'],['لا توجد إشعارات بعد.','No notifications yet.'],['🔔 كل الإشعارات','🔔 All notifications'],
 ['🏷 أستاذ معتمد','🏷 Approved instructor'],['🏷 المالك','🏷 Owner'],['🏷 طالب','🏷 Student'],['🎓 المرحلة','🎓 Year'],['📚 كورسات فعّالة:','📚 Active courses:'],['⭐ تقييماتك:','⭐ Your reviews:'],['📅 عضو منذ','📅 Member since'],['🔗 تيليجرام مرتبط منذ','🔗 Telegram linked since'],['✏️ تعديل ملفي','✏️ Edit my profile'],['⚙️ الإعدادات','⚙️ Settings'],
 ['الكورسات المتاحة','Available courses'],['لا توجد كورسات منشورة بعد.','No published courses yet.'],['🔎 البحث في التطبيق','🔎 Search in the app'],
 // instructor
 ['لوحة الأستاذ','Instructor dashboard'],['📚 كورسات منشورة:','📚 Published courses:'],['· مسودات/مراجعة:','· Drafts/in review:'],['👥 مشتركون فعّالون:','👥 Active subscribers:'],['📥 طلبات اشتراك جديدة:','📥 New subscription requests:'],
 ['❓ أسئلة بانتظار ردّك:','❓ Questions awaiting your reply:'],['⭐ متوسط تقييمك:','⭐ Your average rating:'],['🪪 الترخيص:','🪪 License:'],['بلا حدود','unlimited'],['غير مفعّل','not active'],
 ['📥 الطلبات','📥 Requests'],['🔑 إصدار كود','🔑 Issue a code'],['❓ الأسئلة','❓ Questions'],['📎 إضافة ملف لمحاضرة','📎 Add a file to a lecture'],['🎬 الاستوديو','🎬 Studio'],
 ['كورساتك','Your courses'],['لا كورسات بعد. أنشئ أول كورس من الاستوديو.','No courses yet. Create your first course in the Studio.'],['الكورس غير موجود.','Course not found.'],
 ['عند الإدارة للمراجعة','with the admins for review'],['أُعيد للتعديل','returned for edits'],['منشور','Published'],['مسودة','Draft'],
 ['🎬 المحاضرات:','🎬 Lectures:'],['👥 المشتركون:','👥 Subscribers:'],['⭐ التقييم:','⭐ Rating:'],['📥 طلبات جديدة:','📥 New requests:'],['📎 إضافة ملف','📎 Add a file'],['✏️ تعديل في الاستوديو','✏️ Edit in the Studio'],
 ['📥 لا توجد طلبات اشتراك جديدة.','📥 No new subscription requests.'],['📥 كل الطلبات','📥 All requests'],['طلبات اشتراك جديدة','New subscription requests'],
 ['بعد القبول: استلم الدفع ثم أصدر الكود من «المشتركون والطلبات» في التطبيق.','After accepting: receive the payment, then issue the code from “Subscribers & requests” in the app.'],
 ['✅ قبول','✅ Accept'],['✖️ اعتذار','✖️ Decline'],['📥 فتح الطلبات في التطبيق','📥 Open requests in the app'],['هذا الطلب لم يعد متاحاً','This request is no longer available'],['تم القبول ✅','Accepted ✅'],['تم الاعتذار','Declined'],
 ['قبل الأستاذ طلب اشتراكك','The instructor accepted your request'],['». أكمل الدفع حسب تعليماته، وسيصلك الكود.','». Complete the payment as instructed and you’ll receive the code.'],['اعتذر الأستاذ عن طلب اشتراكك','The instructor declined your request'],
 ['❓ لا توجد أسئلة بانتظار ردّك. 👏','❓ No questions awaiting your reply. 👏'],['أسئلة بانتظار ردّك','Questions awaiting your reply'],['↩️ ردّ على','↩️ Reply to'],['السؤال لم يعد متاحاً.','The question is no longer available.'],['السؤال لم يعد متاحاً','The question is no longer available'],
 ['✍️ اكتب ردّك على سؤال','✍️ Write your reply to the question from'],['يظهر ردّك تحت السؤال في صفحة الكورس ويصل للطالب. أرسل /cancel للإلغاء.','Your reply appears under the question on the course page and reaches the student. Send /cancel to cancel.'],['ردّك…','Your reply…'],
 ['📎 لا توجد كورسات يمكن إضافة ملفات إليها (يلزم ترخيص فعّال).','📎 No courses you can add files to (an active license is needed).'],['اختر الكورس:','Choose the course:'],['لا محاضرات في هذا الكورس بعد. أضفها من الاستوديو.','No lectures in this course yet. Add them in the Studio.'],['📎 اختر المحاضرة:','📎 Choose the lecture:'],['المحاضرة غير متاحة','The lecture isn’t available'],
 ['📎 أرسل الآن ملف','📎 Now send a'],['أو صورة (حتى ٢٠ ميغابايت) لمحاضرة «','or an image (up to 20 MB) for the lecture «'],['أرسله كـ«ملف» للحفاظ على الجودة. /cancel للإلغاء.','Send it as a “file” to keep the quality. /cancel to cancel.'],
 ['الرد فارغ. اكتب ردّك أو /cancel.','The reply is empty. Write your reply or /cancel.'],['✅ نُشر ردّك تحت السؤال ووصل للطالب.','✅ Your reply is posted under the question and sent to the student.'],['❓ بقية الأسئلة','❓ More questions'],
 ['💬 <b>ردّ الأستاذ على سؤالك','💬 <b>The instructor answered your question'],['ردّ الأستاذ على سؤالك','The instructor answered your question'],['📖 افتح النقاش','📖 Open the discussion'],
 ['أرسل ملف PDF أو صورة، أو /cancel.','Send a PDF or an image, or /cancel.'],['تخزين الملفات غير متاح الآن.','File storage isn’t available now.'],['الملف أكبر من ٢٠ ميغابايت.','The file is larger than 20 MB.'],['المحاضرة لم تعد متاحة.','The lecture is no longer available.'],
 ['وصلت المحاضرة للحد الأقصى من الملفات (','The lecture has reached its file limit ('],['تعذّر استلام الملف من تيليجرام. أعد الإرسال.','Couldn’t receive the file from Telegram. Send it again.'],['الملف فارغ أو كبير جداً.','The file is empty or too large.'],
 ['النوع غير مدعوم. المسموح: PDF، PNG، JPG، WebP.','Unsupported type. Allowed: PDF, PNG, JPG, WebP.'],['✅ أُضيف «','✅ Added «'],['» إلى محاضرة «','» to the lecture «'],['». يظهر للمشتركين تحت الفيديو.','». Subscribers see it under the video.'],['📎 ملف آخر','📎 Another file'],
 ['لإضافة ملف لمحاضرة: لوحة الأستاذ ← 📎 إضافة ملف، ثم اختر المحاضرة وأرسل الملف.','To add a file to a lecture: Instructor dashboard → 📎 Add a file, choose the lecture, then send the file.'],
 ['هذه اللوحة للأساتذة المعتمدين','This dashboard is for approved instructors'],['تم الإلغاء.','Cancelled.'],['غير مسموح','Not allowed'],
 // owner
 ['لوحة المالك','Owner dashboard'],['👥 المستخدمون:','👥 Users:'],['اليوم · +',' today · +'],['أسبوع)',' this week)'],['🧑‍🏫 أساتذة معتمدون:','🧑‍🏫 Approved instructors:'],['· طلبات انضمام:','· Join requests:'],['· بانتظار المراجعة:','· Awaiting review:'],
 ['🎟 اشتراكات فعّالة:','🎟 Active subscriptions:'],['· طلبات مفتوحة:','· Open requests:'],['⭐ تقييمات:','⭐ Reviews:'],['· 💬 تعليقات اليوم:','· 💬 Comments today:'],['⚠️ بلاغات مفتوحة:','⚠️ Open reports:'],['🔗 حسابات مرتبطة بتيليجرام:','🔗 Accounts linked to Telegram:'],
 ['القرارات (القبول، النشر، الإعدادات) تتم من لوحة التحكم في التطبيق بعد التحقق الثنائي.','Decisions (approvals, publishing, settings) are made in the app’s Control panel after two-step verification.'],
 ['🧑‍🏫 طلبات الأساتذة','🧑‍🏫 Instructor requests'],['📚 بانتظار المراجعة','📚 Awaiting review'],['⚠️ البلاغات','⚠️ Reports'],['👥 آخر التسجيلات','👥 Latest sign-ups'],['💬 آخر التقييمات والتعليقات','💬 Latest reviews & comments'],['🛠 حالة النظام','🛠 System health'],['🛡 لوحة التحكم','🛡 Control panel'],
 ['🧑‍🏫 طلبات انضمام الأساتذة','🧑‍🏫 Instructor join requests'],['📚 كورسات بانتظار المراجعة','📚 Courses awaiting review'],['⚠️ البلاغات المفتوحة','⚠️ Open reports'],['— سبب','— reason'],
 ['• أخطاء الواجهة آخر ٢٤ ساعة:','• Interface errors, last 24 h:'],['• جلسات فعّالة:','• Active sessions:'],['• تشغيل محاضرات آخر ٢٤ ساعة:','• Lecture plays, last 24 h:'],['• آخر ترحيل لقاعدة البيانات:','• Latest database migration:'],
 ['لا شيء الآن ✅','Nothing right now ✅'],['🛡 فتح في لوحة التحكم','🛡 Open in the Control panel'],
 ['✨ حُفظت','✨ Saved'],['إيموجي مميّزة:','custom emoji:'],['تظهر الآن مكان الإيموجي العادية في أزرار البوت ورسائله (يلزم أن يكون مالك البوت مشتركاً في Telegram Premium). لحذفها أرسل /emoji_reset','They now replace the ordinary emoji in the bot’s buttons and messages (the bot owner needs Telegram Premium). To remove them send /emoji_reset'],['تمت إعادة الإيموجي العادية.','Ordinary emoji restored.'],['⚠️ هل تريد حذف كل الإيموجي المميّزة المحفوظة؟ لا يمكن التراجع.','⚠️ Delete all saved custom emoji? This cannot be undone.'],['🗑 نعم، احذفها','🗑 Yes, delete them'],['↩️ إلغاء','↩️ Cancel'],['أُلغي الحذف، الإيموجي باقية.','Cancelled, your emoji are kept.'],
 // notifications (notify.mjs, social.mjs, monitor.mjs, reminders)
 ['طلب انضمام أستاذ جديد','New instructor join request'],['ردّ على طلب انضمام','Reply to a join request'],['كورس بانتظار المراجعة','Course awaiting review'],['بلاغ جديد عن كورس','New report about a course'],['راجعه من لوحة التحكم.','Review it in the Control panel.'],
 ['طلب اشتراك جديد','New subscription request'],['يطلب الاشتراك في «','asks to subscribe to «'],['». أكمل الخطوات في التطبيق.','». Complete the steps in the app.'],['السبب:','Reason:'],
 ['أصدر الأستاذ اشتراكك','The instructor issued your subscription'],['». افتح التطبيق وفعّله بضغطة واحدة.','». Open the app and activate it with one tap.'],
 ['قُبل طلب انضمامك كأستاذ','Your instructor application was accepted'],['الخطوة التالية: تفعيل ترخيص الأستاذ بالكود الذي تصلك من الإدارة.','Next step: activate your instructor license with the code the admins send you.'],
 ['لم يُقبل طلب انضمامك كأستاذ','Your instructor application wasn’t accepted'],['التفاصيل في التطبيق.','Details are in the app.'],['طلبت الإدارة معلومات إضافية','The admins asked for more information'],['لطلب انضمامك كأستاذ. أكملها من التطبيق.','for your instructor application. Complete it in the app.'],
 ['يمكنك تقديم طلب انضمام جديد','You can submit a new join request'],['نُشر كورسك','Your course is published'],['» متاح الآن للطلاب.','» is now available to students.'],['أُعيد كورسك للتعديل','Your course was returned for edits'],['». التفاصيل في الاستوديو.','». Details are in the Studio.'],['أُوقف كورسك مؤقتاً','Your course was paused'],
 ['حساب جديد','New account'],['· عبر تيليجرام','· via Telegram'],['· عبر Google','· via Google'],
 ['تقييم جديد','New review'],['ردّ الأستاذ</b>','Instructor reply</b>'],['ردّ جديد</b>','New reply</b>'],['سؤال جديد</b>','New question</b>'],['تعليق جديد</b>','New comment</b>'],[' على تقييمك',' to your review'],[' على تعليقك',' to your comment'],['ردّ من البوت: /teacher ← الأسئلة','Reply from the bot: /teacher → Questions'],
 ['ملخص فارموسيا اليومي','Pharmosia daily summary'],['حسابات جديدة:','New accounts:'],['· المجموع:','· Total:'],['نشطون آخر ٢٤ ساعة:','Active in the last 24 h:'],['ملفات الدروس:','Lesson files:'],['MB من 1024 MB مجاناً)','MB of 1024 MB free)'],
 ['طلبات أساتذة بانتظارك:','Instructor requests waiting:'],['· كورسات للمراجعة:','· Courses to review:'],['✅ لا أخطاء عند المستخدمين','✅ No user errors'],['⚠️ أخطاء عند المستخدمين:','⚠️ User errors:'],
 ['سؤال جديد في «','New question in «'],['تعليق جديد في «','New comment in «'],['ردّ الأستاذ في «','Instructor reply in «'],['ردّ جديد من ','New reply from '],
 ['\nفي «','\nin «'],['🎬 <b>المحاضرات</b>','🎬 <b>Lectures</b>'],['📚 <b>كورساتي</b>','📚 <b>My courses</b>'],['📚 <b>كورساتك</b>','📚 <b>Your courses</b>'],['<b>إضافة ملف لمحاضرة</b>','<b>Add a file to a lecture</b>'],['<b>فارموسيا</b>','<b>Pharmosia</b>'],['🔎 <b>الكورسات المتاحة</b>','🔎 <b>Available courses</b>'],['🔔 <b>آخر الإشعارات</b>','🔔 <b>Latest notifications</b>'],['👑 <b>لوحة المالك</b>','👑 <b>Owner dashboard</b>'],['🧑‍🏫 <b>لوحة الأستاذ</b>','🧑‍🏫 <b>Instructor dashboard</b>'],
 // reminders and weekly report (nudges.mjs)
 ['اشتقنا لك في فارموسيا','We miss you at Pharmosia'],['منذ آخر دراسة لك في «','since you last studied «'],['▶️ التالي: «','▶️ Next: «'],['عشر دقائق اليوم تكفي لتبقى على المسار 💪','Ten minutes today keep you on track 💪'],['▶️ تابع المحاضرة','▶️ Continue the lecture'],
 ['تقريرك الأسبوعي في فارموسيا','Your weekly Pharmosia report'],['🆕 مشتركون جدد:','🆕 New subscribers:'],['· المجموع الفعّال:','· Active in total:'],['👥 طلاب درسوا هذا الأسبوع:','👥 Students who studied this week:'],['✅ محاضرات أُكملت:','✅ Lectures completed:'],
 ['⭐ تقييمات جديدة:','⭐ New reviews:'],['· متوسط تقييمك:','· Your average rating:'],['❓ أسئلة جديدة:','❓ New questions:'],['· بانتظار ردّك:','· Awaiting your reply:'],['📥 طلبات اشتراك مفتوحة:','📥 Open subscription requests:'],['🔥 الأكثر مشاهدة: «','🔥 Most watched: «'],
 ['البداية وفتح فارموسيا','Start and open Pharmosia'],['حالة ربط حسابك','Your account link status'],['فصل حسابك عن تيليجرام','Unlink your account from Telegram'],['المساعدة','Help'],
 ['تسجيل الدخول','signing in'],['\n\nلـ','\n\nFor '],['</b> على «','</b> on «'],[' في «',' in «'],['لـ«','for «'],
 // question bank (qbbot.mjs)
 ['📱 افتح في التطبيق','📱 Open in the app'],['📱 افتحه في التطبيق','📱 Open it in the app'],['🧠 <b>بنك الأسئلة</b>','🧠 <b>Question bank</b>'],['🧠 بنك الأسئلة','🧠 Question bank'],
 ['🔒 <b>هذه المجموعة للمشتركين</b>','🔒 <b>This set is for subscribers</b>'],['تُفتح بكود اشتراك بنك الأسئلة. فعّله من التطبيق:','It opens with a question-bank subscription code. Activate it in the app:'],['<b>بنك الأسئلة ← تفعيل الاشتراك</b>.','<b>Question bank → Activate subscription</b>.'],
 ['✅ تأكيد الإجابة','✅ Confirm answer'],['لا توجد أسئلة متاحة هنا الآن.','No questions are available here right now.'],['☑️ <i>اختر كل الإجابات الصحيحة ثم اضغط تأكيد الإجابة</i>','☑️ <i>Select all correct answers, then tap Confirm answer</i>'],
 ['🎉 <b>إجابة صحيحة</b>','🎉 <b>Correct answer</b>'],['❌ <b>إجابة غير صحيحة</b>','❌ <b>Incorrect answer</b>'],['⏭ التالي','⏭ Next'],['🔖 محفوظ ✓','🔖 Saved ✓'],['🔖 احفظ','🔖 Save'],
 ['لا توجد أسئلة منشورة بعد. سيعلن عنها هنا حال نشرها.','No questions are published yet. They will appear here once published.'],
 ['✅ أجبت: <b>','✅ Answered: <b>'],['</b> · 🎯 الدقة: <b>','</b> · 🎯 Accuracy: <b>'],['🔁 أخطاء حان وقت مراجعتها: <b>','🔁 Mistakes due for review: <b>'],['🔖 أسئلة محفوظة: <b>','🔖 Saved questions: <b>'],
 ['📚 المتاح: <b>','📚 Available: <b>'],['</b> سؤالاً في <b>','</b> questions in <b>'],['</b> مجموعة','</b> sets'],['🔓 اشتراكك فعّال: كل المجموعات مفتوحة','🔓 Your subscription is active: every set is open'],
 ['تقدّمك هنا هو نفسه في التطبيق والتطبيق المصغّر.','Your progress here is the same in the app and the Mini App.'],['▶️ سؤال سريع','▶️ Quick question'],['🔁 راجع أخطائي (','🔁 Review my mistakes ('],['🔖 أسئلتي المحفوظة (','🔖 My saved questions ('],
 ['📚 المواد والمجموعات','📚 Subjects and sets'],['لا توجد مواد منشورة بعد.','No subjects are published yet.'],['📚 <b>المواد</b>','📚 <b>Subjects</b>'],['اختر مادة لترى مجموعاتها.','Choose a subject to see its sets.'],
 ['📄 صفحة ','📄 Page '],['🔒 للمشتركين · ✅ نسبة ما أجبته','🔒 subscribers only · ✅ answered so far'],['↩️ المواد','↩️ Subjects'],['📚 المواد','📚 Subjects'],
 ['لا توجد أسئلة متاحة لك الآن.','No questions are available to you right now.'],['🏁 <b>انتهت المجموعة</b>','🏁 <b>Set finished</b>'],['دقتك في أسئلتها:','Your accuracy on its questions:'],
 ['🎉 <b>لا أخطاء مستحقة الآن</b>','🎉 <b>No mistakes due right now</b>'],['أحسنت! ستظهر أخطاؤك هنا حين يحين وقت مراجعتها.','Well done! Your mistakes will appear here when they are due for review.'],
 ['لا أسئلة محفوظة بعد. اضغط «🔖 احفظ» تحت أي سؤال.','No saved questions yet. Tap “🔖 Save” under any question.'],['🏁 <b>انتهت أسئلتك المحفوظة</b>','🏁 <b>You have finished your saved questions</b>'],
 ['هذا السؤال لم يعد متاحاً','This question is no longer available'],['اختر إجابة أولاً','Choose an answer first'],['بلغت حدّ الإجابات اليومي. عُد غداً 🌙','You have reached today’s answer limit. Come back tomorrow 🌙'],['تعذّر تسجيل الإجابة','Could not record the answer'],
 ['✅ صحيح','✅ Correct'],['❌ غير صحيح','❌ Incorrect'],['تعذّر الحفظ','Could not save'],['وصلت حدّ المحفوظات','You reached the saved-questions limit'],['أُزيل من المحفوظات','Removed from saved'],['🔖 حُفظ','🔖 Saved'],
 ['/qbank بنك الأسئلة','/qbank Question bank'],
 ['/ask اسأل المساعد','/ask Ask the assistant'],['🤖 اسأل المساعد','🤖 Ask the assistant'],['🤖 اكتب سؤالك لمساعد فارموسيا','🤖 Type your question for the Pharmosia assistant'],
 ['🗳 كاختبار تيليجرام','🗳 As a Telegram quiz'],['📤 شارك البنك','📤 Share the bank'],['📋 نسخ رابط الدعوة','📋 Copy invite link'],['🎉 أداء ممتاز!','🎉 Excellent performance!'],
 ['تعذّر فتح السؤال','Could not open the question'],['هذا السؤال طويل لاختبار تيليجرام — أجبه من الأزرار','This question is too long for a Telegram quiz — answer it with the buttons'],['تعذّر إنشاء الاختبار','Could not create the quiz'],
 ['اربط حسابك أولاً لتستخدم بنك الأسئلة والمساعد من هنا.','Link your account first to use the question bank and the assistant here.'],
 ['💡 اكتب سؤالك هنا مباشرة (أو أرسل صورة) وسيجيبك المساعد، وردّ على إجابته لتكمل. وفي أي محادثة أو مجموعة اذكر <b>@Pharmoapp</b> مع سؤالك، أو اكتبه ثم كلمة للبحث ومشاركة الكورسات وبنك الأسئلة.','💡 Write your question here directly (or send a picture) and the assistant answers; reply to its answer to continue. In any chat or group mention <b>@Pharmoapp</b> with your question, or type it followed by a word to search and share courses and the question bank.'],
];
const MAP=new Map(PAIRS);
const RX=new RegExp(PAIRS.map(p=>p[0]).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&')).join('|'),'g');
const DIG=s=>s.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/٬/g,',').replace(/٫/g,'.').replace(/٪/g,'%').replace(/،/g,',').replace(/؟/g,'?');
// counted phrases: "قبل ٥ د", "متبقٍ ٣ يوماً", " · ١٢ يوم"
const COUNTS=[[/مرّت ([0-9٠-٩٬,]+) أيام/g,'It’s been $1 days'],[/قبل ([0-9٠-٩٬,]+) د/g,'$1 min ago'],[/قبل ([0-9٠-٩٬,]+) س/g,'$1 h ago'],[/قبل ([0-9٠-٩٬,]+) يوم/g,'$1 d ago'],[/متبقٍ ([0-9٠-٩٬,]+) يوماً/g,'$1 days left'],[/([0-9٠-٩٬,]+) يوم(?=$|\s|<)/g,'$1 days'],[/حتى (\d{4}-\d\d-\d\d)/g,'until $1']];
export function toEn(s){
 if(typeof s!=='string'||!/[؀-ۿ]/.test(s))return typeof s==='string'?DIG(s):s;
 for(const [rx,to] of COUNTS)s=s.replace(rx,to);
 return DIG(s.replace(RX,m=>MAP.get(m)));
}
function kb(m){
 if(!m||typeof m!=='object')return m;
 const out={...m};
 for(const k of ['inline_keyboard','keyboard'])if(Array.isArray(m[k]))out[k]=m[k].map(r=>Array.isArray(r)?r.map(b=>b&&typeof b==='object'?{...b,text:toEn(b.text)}:typeof b==='string'?toEn(b):b):r);
 if(typeof m.input_field_placeholder==='string')out.input_field_placeholder=toEn(m.input_field_placeholder);
 return out;
}
export function localize(body){
 if(!body||typeof body!=='object')return body;
 const b={...body};
 for(const k of ['text','caption'])if(typeof b[k]==='string')b[k]=toEn(b[k]);
 if(b.reply_markup)b.reply_markup=kb(b.reply_markup);
 if(b.menu_button&&typeof b.menu_button.text==='string')b.menu_button={...b.menu_button,text:toEn(b.menu_button.text)};
 return b;
}
// A fetcher that turns every Bot API call into English; the Telegram file download (GET) passes through untouched.
export function langFetch(fetcher,lang){
 const f=(fetcher&&fetcher.raw)||fetcher||fetch;
 if(lang!=='en')return f;
 const w=(url,init)=>{
  if(init&&init.method==='POST'&&typeof init.body==='string'&&/api\.telegram\.org\/bot/.test(String(url))){
   try{return f(url,{...init,body:JSON.stringify(localize(JSON.parse(init.body)))})}catch{/* send as written */}
  }
  return f(url,init);
 };
 w.raw=f;w.lang='en';
 return w;
}
const norm=v=>v==='en'?'en':v==='ar'?'ar':null;
// The bot's language for a Telegram user: linked account's language → choice made in the bot → Telegram's language.
export async function botLang(db,tgid,code){
 if(db&&tgid){
  try{
   const r=await q(db,"SELECT u.locale FROM telegram_links l JOIN users u ON u.id=l.user_id WHERE l.telegram_user_id=?",String(tgid)).first();
   if(r&&norm(r.locale))return norm(r.locale);
   const p=await q(db,'SELECT lang FROM bot_prefs WHERE telegram_user_id=?',String(tgid)).first();
   if(p&&norm(p.lang))return norm(p.lang);
  }catch{/* table missing in old test databases */}
 }
 return /^en/i.test(String(code||''))?'en':'ar';
}
// The language of a linked account (for notifications sent to it).
export async function userLang(db,uid){try{const r=await q(db,'SELECT locale FROM users WHERE id=?',uid).first();return norm(r?.locale)||'ar'}catch{return 'ar'}}
export async function setBotLang(db,tgid,lang,uid){
 const l=norm(lang);if(!l)return false;
 const st=[q(db,'INSERT INTO bot_prefs(telegram_user_id,lang) VALUES (?,?) ON CONFLICT(telegram_user_id) DO UPDATE SET lang=excluded.lang,updated_at=unixepoch()',String(tgid),l)];
 if(uid)st.push(q(db,"UPDATE users SET locale=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",l,uid));
 await db.batch(st);return true;
}
