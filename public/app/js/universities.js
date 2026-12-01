/* Pharmosia — reference lists used by registration.
   Universities: seed list, grouped by broad discipline coverage
   (health · eng · sci · hum). The review team verifies coverage before
   launch; users can request a missing university from the sign-up form.
   Text pairs are [arabic, english]. */
'use strict';
window.REF = (function () {
  var disciplines = [
    { id: 'med', years: 6, name: ['الطب', 'Medicine'], icon: 'stethoscope', k: 'k-mint', group: 'health' },
    { id: 'pharm', years: 5, name: ['الصيدلة', 'Pharmacy'], icon: 'pill', k: 'k-indigo', group: 'health' },
    { id: 'dent', years: 5, name: ['طب الأسنان', 'Dentistry'], icon: 'tooth', k: 'k-sky', group: 'health' },
    { id: 'nurs', years: 4, name: ['التمريض', 'Nursing'], icon: 'heart', k: 'k-rose', group: 'health' },
    { id: 'lab', years: 4, name: ['التحليلات المرضية', 'Medical laboratory'], icon: 'flask', k: 'k-gold', group: 'health' },
    { id: 'eng', years: 4, name: ['الهندسة', 'Engineering'], icon: 'gear2', k: 'k-slate', group: 'eng' },
    { id: 'cs', years: 4, name: ['علوم الحاسوب', 'Computer science'], icon: 'cpu', k: 'k-violet', group: 'eng' },
    { id: 'law', years: 4, name: ['القانون', 'Law'], icon: 'scale', k: 'k-gold', group: 'hum' },
    { id: 'biz', years: 4, name: ['الإدارة والاقتصاد', 'Business & economics'], icon: 'briefcase', k: 'k-green', group: 'hum' },
    { id: 'sci', years: 4, name: ['العلوم', 'Sciences'], icon: 'flask', k: 'k-sky', group: 'sci' },
    { id: 'other', years: 6, name: ['تخصص آخر', 'Other field'], icon: 'cap', k: 'k-slate', group: 'any' }
  ];

  /* Seed list of Iraqi universities. Coverage tags are broad groups and are
     verified by the review team before going live; users can request
     additions (see "add university" in the profile). */
  var ALL = ['health', 'eng', 'sci', 'hum'];
  var universities = [
    { id: 'uob', name: ['جامعة بغداد', 'University of Baghdad'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ALL },
    { id: 'mus', name: ['الجامعة المستنصرية', 'Mustansiriyah University'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ALL },
    { id: 'nah', name: ['جامعة النهرين', 'Al-Nahrain University'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ALL },
    { id: 'uot', name: ['الجامعة التكنولوجية', 'University of Technology'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ['eng', 'sci'] },
    { id: 'mtu', name: ['الجامعة التقنية الوسطى', 'Middle Technical University'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ['health', 'eng', 'hum'] },
    { id: 'iraqia', name: ['الجامعة العراقية', 'Al-Iraqia University'], city: ['بغداد', 'Baghdad'], type: 'gov', groups: ALL },
    { id: 'ubas', name: ['جامعة البصرة', 'University of Basrah'], city: ['البصرة', 'Basrah'], type: 'gov', groups: ALL },
    { id: 'stu', name: ['الجامعة التقنية الجنوبية', 'Southern Technical University'], city: ['البصرة', 'Basrah'], type: 'gov', groups: ['health', 'eng', 'hum'] },
    { id: 'mosul', name: ['جامعة الموصل', 'University of Mosul'], city: ['نينوى', 'Nineveh'], type: 'gov', groups: ALL },
    { id: 'ninevah', name: ['جامعة نينوى', 'University of Ninevah'], city: ['نينوى', 'Nineveh'], type: 'gov', groups: ['health', 'eng', 'sci'] },
    { id: 'ntu', name: ['الجامعة التقنية الشمالية', 'Northern Technical University'], city: ['نينوى', 'Nineveh'], type: 'gov', groups: ['health', 'eng', 'hum'] },
    { id: 'kufa', name: ['جامعة الكوفة', 'University of Kufa'], city: ['النجف', 'Najaf'], type: 'gov', groups: ALL },
    { id: 'atu', name: ['جامعة الفرات الأوسط التقنية', 'Al-Furat Al-Awsat Technical University'], city: ['النجف', 'Najaf'], type: 'gov', groups: ['health', 'eng', 'hum'] },
    { id: 'jabir', name: ['جامعة جابر بن حيان الطبية', 'Jabir Ibn Hayyan Medical University'], city: ['النجف', 'Najaf'], type: 'gov', groups: ['health'] },
    { id: 'babylon', name: ['جامعة بابل', 'University of Babylon'], city: ['بابل', 'Babylon'], type: 'gov', groups: ALL },
    { id: 'karbala', name: ['جامعة كربلاء', 'University of Kerbala'], city: ['كربلاء', 'Karbala'], type: 'gov', groups: ALL },
    { id: 'qadisiyah', name: ['جامعة القادسية', 'University of Al-Qadisiyah'], city: ['الديوانية', 'Diwaniyah'], type: 'gov', groups: ALL },
    { id: 'wasit', name: ['جامعة واسط', 'University of Wasit'], city: ['واسط', 'Wasit'], type: 'gov', groups: ALL },
    { id: 'thiqar', name: ['جامعة ذي قار', 'University of Thi-Qar'], city: ['ذي قار', 'Dhi Qar'], type: 'gov', groups: ALL },
    { id: 'maysan', name: ['جامعة ميسان', 'University of Misan'], city: ['ميسان', 'Maysan'], type: 'gov', groups: ALL },
    { id: 'muthanna', name: ['جامعة المثنى', 'Al-Muthanna University'], city: ['المثنى', 'Muthanna'], type: 'gov', groups: ALL },
    { id: 'anbar', name: ['جامعة الأنبار', 'University of Anbar'], city: ['الأنبار', 'Anbar'], type: 'gov', groups: ALL },
    { id: 'fallujah', name: ['جامعة الفلوجة', 'University of Fallujah'], city: ['الأنبار', 'Anbar'], type: 'gov', groups: ['health', 'sci', 'hum'] },
    { id: 'tikrit', name: ['جامعة تكريت', 'Tikrit University'], city: ['صلاح الدين', 'Salah al-Din'], type: 'gov', groups: ALL },
    { id: 'samarra', name: ['جامعة سامراء', 'University of Samarra'], city: ['صلاح الدين', 'Salah al-Din'], type: 'gov', groups: ['health', 'sci', 'hum'] },
    { id: 'diyala', name: ['جامعة ديالى', 'University of Diyala'], city: ['ديالى', 'Diyala'], type: 'gov', groups: ALL },
    { id: 'kirkuk', name: ['جامعة كركوك', 'University of Kirkuk'], city: ['كركوك', 'Kirkuk'], type: 'gov', groups: ALL },
    { id: 'salahaddin', name: ['جامعة صلاح الدين', 'Salahaddin University'], city: ['أربيل', 'Erbil'], type: 'gov', groups: ['eng', 'sci', 'hum'] },
    { id: 'hmu', name: ['جامعة هولير الطبية', 'Hawler Medical University'], city: ['أربيل', 'Erbil'], type: 'gov', groups: ['health'] },
    { id: 'suli', name: ['جامعة السليمانية', 'University of Sulaimani'], city: ['السليمانية', 'Sulaymaniyah'], type: 'gov', groups: ALL },
    { id: 'duhok', name: ['جامعة دهوك', 'University of Duhok'], city: ['دهوك', 'Duhok'], type: 'gov', groups: ALL },
    { id: 'kafeel', name: ['جامعة الكفيل', 'Al-Kafeel University'], city: ['النجف', 'Najaf'], type: 'priv', groups: ['health', 'eng', 'hum'] },
    { id: 'ameed', name: ['جامعة العميد', 'Alameed University'], city: ['كربلاء', 'Karbala'], type: 'priv', groups: ['health', 'eng'] },
    { id: 'mustaqbal', name: ['جامعة المستقبل', 'Al-Mustaqbal University'], city: ['بابل', 'Babylon'], type: 'priv', groups: ['health', 'eng', 'sci', 'hum'] },
    { id: 'israa', name: ['جامعة الإسراء', 'Al-Israa University'], city: ['بغداد', 'Baghdad'], type: 'priv', groups: ['health', 'eng', 'hum'] },
    { id: 'mansour', name: ['كلية المنصور الجامعة', 'Al-Mansour University College'], city: ['بغداد', 'Baghdad'], type: 'priv', groups: ['eng', 'hum'] },
    { id: 'dijlah', name: ['جامعة دجلة', 'Dijlah University'], city: ['بغداد', 'Baghdad'], type: 'priv', groups: ['health', 'eng', 'hum'] }
  ];
  var groupOf = { med: 'health', pharm: 'health', dent: 'health', nurs: 'health', lab: 'health', eng: 'eng', cs: 'eng', law: 'hum', biz: 'hum', sci: 'sci', other: 'any' };
  var stages = [['المرحلة الأولى', '1st year'], ['المرحلة الثانية', '2nd year'], ['المرحلة الثالثة', '3rd year'], ['المرحلة الرابعة', '4th year'], ['المرحلة الخامسة', '5th year'], ['المرحلة السادسة', '6th year'], ['خريج', 'Graduate']];

  /* Study years follow the field: Medicine 6, Pharmacy & Dentistry 5, most others 4.
     Index 6 always means "Graduate" so stored values stay compatible everywhere. */
  var GRAD = 6;
  function stagesFor(id) {
    var d = disciplines.find(function (x) { return x.id === id; });
    var n = d ? d.years : 6, out = [];
    for (var i = 0; i < n; i++) out.push(i);
    out.push(GRAD);
    return out;
  }
  var groupNames = { health: ['التخصصات الصحية', 'Health sciences'], eng: ['الهندسة والتقنية', 'Engineering & tech'], hum: ['الإنسانية والإدارية', 'Humanities & business'], sci: ['العلوم الصرفة', 'Pure sciences'], any: ['أخرى', 'Other'] };

  var govs = [['بغداد', 'Baghdad'], ['البصرة', 'Basrah'], ['نينوى', 'Nineveh'], ['أربيل', 'Erbil'], ['السليمانية', 'Sulaymaniyah'], ['دهوك', 'Duhok'], ['كركوك', 'Kirkuk'], ['الأنبار', 'Anbar'], ['صلاح الدين', 'Salah al-Din'], ['ديالى', 'Diyala'], ['بابل', 'Babylon'], ['كربلاء', 'Karbala'], ['النجف', 'Najaf'], ['القادسية', 'Al-Qadisiyah'], ['واسط', 'Wasit'], ['ميسان', 'Maysan'], ['ذي قار', 'Dhi Qar'], ['المثنى', 'Muthanna'], ['حلبجة', 'Halabja']];
  var cityGov = { 'الديوانية': 'القادسية' };   // university city → governorate where the names differ
  return { disciplines: disciplines, universities: universities, groupOf: groupOf, stages: stages, GRAD: GRAD, stagesFor: stagesFor, groupNames: groupNames, govs: govs, govOf: function (u) { return cityGov[u.city[0]] || u.city[0]; } };
})();
