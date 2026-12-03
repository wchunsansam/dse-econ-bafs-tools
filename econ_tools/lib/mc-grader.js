(function () {
  "use strict";

  const TEACHER_USER = "Sam";
  const TCH_KEY = "htms-mc-teachers-v1";
  const TEACHER_SEEDS = [
    { user: "Sam", password: "0312", name: "Sam Wong" },
    { user: "irene", password: "1234", name: "Irene" },
    { user: "lily", password: "1234", name: "Lily" },
    { user: "kristy", password: "1234", name: "Kristy" }
  ];
  const LS_KEY = "htms-mc-grader-v1";
  const ROLE_KEY = "htms-mc-role";
  const SESSION_KEY = "htms-mc-session-v1";
  const ASG_FILTER_KEY = "htms-mc-asg-filter-v1";
  const STU_FILTER_KEY = "htms-mc-stu-filter-v1";
  const ACC_KEY = "htms-mc-accounts-v1";
  const IDB_NAME = "htms-mc-grader";
  const IDB_STORE = "files";
  const FILE_MAX = 100 * 1024 * 1024;
  const FILE_POST_MAX = 1200000;
  const FILE_BINARY_MAX = 4000000;
  const FILE_CHUNK = 1200000;
  const SUBJECTS = [
    { id: "BAFS-CHI", zh: "企會財(中文)", en: "BAFS (Chinese)" },
    { id: "BAFS-ENG", zh: "BAFS(ENG)", en: "BAFS (English)" },
    { id: "ECON-CHI", zh: "經濟(中文)", en: "ECON (Chinese)" },
    { id: "ECON-ENG", zh: "ECON(ENG)", en: "ECON (English)" },
    { id: "BF", zh: "商業基礎 BF", en: "Business Fundamentals" }
  ];
  const FORMS = [
    { id: "3", zh: "中三", en: "Form 3" },
    { id: "4", zh: "中四", en: "Form 4" },
    { id: "5", zh: "中五", en: "Form 5" },
    { id: "6", zh: "中六", en: "Form 6" }
  ];
  const OPTS = ["A", "B", "C", "D"];

  const L = {
    pageW: 210,
    pageH: 297,
    fidSize: 8,
    fid: [
      { x: 10, y: 10 },
      { x: 192, y: 10 },
      { x: 10, y: 279 },
      { x: 192, y: 279 }
    ],
    ori: { x: 19.6, y: 10, w: 3.4, h: 8 },
    bits: { x0: 108, y: 11.2, pitch: 5.2, size: 3.2 },
    head: { x: 26, w: 52 },
    hw: { x0: 91.0, y0: 26.4, colPitch: 8.5, rowPitch: 4.08, r: 1.18 },
    id: { x0: 121.0, y0: 26.4, colPitch: 7.5, rowPitch: 4.08, r: 1.18 },
    mark: { x0: 164.0, y0: 26.4, colPitch: 7.8, rowPitch: 4.08, r: 1.14 },
    q: {
      x0: 18,
      y0: 76,
      colPitch: 63,
      rowPitch: 10.4,
      opt0: 14,
      optPitch: 9.2,
      r: 1.72,
      cols: 3,
      rows: 20
    },
    time: { x: 12.2, w: 2.1, h: 2.1 }
  };

  function fidCenter(i) {
    const f = L.fid[i];
    return { x: f.x + L.fidSize / 2, y: f.y + L.fidSize / 2 };
  }

  function qPos(k) {
    const col = Math.floor(k / L.q.rows);
    const row = k % L.q.rows;
    const xNum = L.q.x0 + col * L.q.colPitch;
    const cy = L.q.y0 + row * L.q.rowPitch;
    return { col, row, xNum, cy };
  }

  function optCenter(k, optIndex) {
    const p = qPos(k);
    return { x: p.xNum + L.q.opt0 + optIndex * L.q.optPitch, y: p.cy };
  }

  const MC_HEAD_W = 42;
  let sheetKind = "mc";

  function headerShift(kind) {
    const k = kind || sheetKind;
    if (k === "written") return 0;
    const need = L.head.x + MC_HEAD_W + 12 - (L.hw.x0 - 8.6);
    return Math.max(8, Math.min(16, Math.max(0, need)));
  }

  function idCenter(digit, value, kind) {
    return {
      x: L.id.x0 + headerShift(kind) + digit * L.id.colPitch,
      y: L.id.y0 + value * L.id.rowPitch
    };
  }

  function hwCenter(digit, value, kind) {
    return {
      x: L.hw.x0 + headerShift(kind) + digit * L.hw.colPitch,
      y: L.hw.y0 + value * L.hw.rowPitch
    };
  }

  function scoreCenter(place, value) {
    return {
      x: L.mark.x0 + place * L.mark.colPitch,
      y: L.mark.y0 + value * L.mark.rowPitch
    };
  }

  function sheetLang(spec) {
    if (spec && spec.lang === "en") return "en";
    if (spec && spec.lang === "zh") return "zh";
    const s = normalizeSubjectId(spec && spec.subject);
    if (s === "BAFS-ENG" || s === "ECON-ENG" || s === "BF") return "en";
    return "zh";
  }

  function sl(spec, zh, en) {
    return sheetLang(spec) === "en" ? en : zh;
  }

  function sheetSubjectName(spec) {
    const n = normalizeSubjectId(spec && spec.subject);
    const s = SUBJECTS.find((x) => x.id === n);
    if (s) return sl(spec, s.zh, s.en);
    if (n === "ECON") return sl(spec, "經濟 ECON", "ECON");
    if (n === "BAFS") return sl(spec, "企會財 BAFS", "BAFS");
    return (spec && spec.subject) || "";
  }

  const WORK_TYPES = [
    { id: "H", zh: "功課", en: "Homework" },
    { id: "C", zh: "堂課", en: "Classwork" },
    { id: "U", zh: "統測", en: "Uniform test" }
  ];

  function normalizeWorkType(raw) {
    const s = String(raw || "").trim().toUpperCase();
    if (!s) return "";
    if (s === "H" || s === "HW" || s === "HOMEWORK") return "H";
    if (s === "C" || s === "CW" || s === "CLASSWORK" || s === "CLASS") return "C";
    if (s === "U" || s === "UT" || s === "TEST" || s === "UNIFORM") return "U";
    return "";
  }

  function workTypeMeta(id) {
    const n = normalizeWorkType(id);
    return WORK_TYPES.find((x) => x.id === n) || WORK_TYPES[0];
  }

  function asgWorkType(a) {
    return normalizeWorkType(a && a.workType);
  }

  function asgWorkNo(a) {
    if (!a || a.workNo === "" || a.workNo == null) return null;
    const n = Math.round(Number(a.workNo));
    return Number.isFinite(n) ? Math.max(0, Math.min(99, n)) : null;
  }

  function assignmentHwCode(a) {
    const kind = asgWorkType(a);
    const num = asgWorkNo(a);
    if (!kind || num == null) return "";
    return kind + String(num).padStart(2, "0");
  }

  function nextWorkNo(type) {
    const kind = normalizeWorkType(type);
    let max = 0;
    ownTeacherAssignments().forEach((a) => {
      if (asgWorkType(a) !== kind) return;
      if (asgWorkNo(a) > max) max = asgWorkNo(a);
    });
    return Math.min(99, max + 1);
  }

  function parseHwCode(value) {
    const s = String(value || "").trim().toUpperCase();
    const m = /^(H|C|U)(\d)(\d)$/.exec(s);
    if (!m) return null;
    const kind = m[1];
    const num = Number(m[2]) * 10 + Number(m[3]);
    const meta = workTypeMeta(kind);
    const suffix = num ? " " + num : "";
    return {
      code: s,
      kind,
      num,
      ok: true,
      label: meta.zh + suffix,
      labelEn: meta.en + suffix
    };
  }

  function hwDisplay(code) {
    const p = parseHwCode(code);
    if (!p) return String(code || "");
    return p.code + " · " + t(p.label, p.labelEn);
  }

  let lang = "zh";
  const t = (zh, en) => (lang === "en" ? en : zh);
  const $ = (id) => document.getElementById(id);

  function uid() {
    return (globalThis.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + "-" + Math.random().toString(16).slice(2);
  }

  function parseStno(value) {
    const stno = String(value || "").trim().replace(/\.0$/, "");
    if (!/^\d{4}$/.test(stno)) return null;
    const grade = stno[0];
    const classNum = Number(stno[1]);
    const number = stno.slice(2);
    if (classNum < 1 || classNum > 9) {
      return { stno, label: stno, grade, classLetter: "?", number };
    }
    const classLetter = String.fromCharCode(64 + classNum);
    return { stno, label: grade + classLetter + number, grade, classLetter, number };
  }

  function normalizeStno(raw) {
    let s = String(raw || "").trim();
    const quoted = /^=\s*"?([0-9A-Ia-i]+)"?\s*$/.exec(s);
    if (quoted) s = quoted[1];
    s = s.toUpperCase().replace(/[\s-]/g, "");
    if (/^\d+\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    if (/^\d{4}$/.test(s)) return s;
    const m = /^([1-6])([A-I])(\d{2})$/.exec(s);
    if (m) return m[1] + String(m[2].charCodeAt(0) - 64) + m[3];
    return null;
  }

  function stnoLabel(stno) {
    const p = parseStno(stno);
    return p ? p.stno + "（" + p.label + "）" : String(stno || "");
  }

  function formOfStno(stno) {
    const p = parseStno(stno);
    return p && /^[1-6]$/.test(p.grade) ? p.grade : "";
  }

  function normalizeForm(raw) {
    const s = String(raw || "").trim();
    return /^[1-6]$/.test(s) ? s : "";
  }

  function normalizeForms(raw) {
    const ids = Array.isArray(raw) ? raw : String(raw || "").split(/[,+\s]+/);
    const out = [];
    ids.forEach((x) => {
      const f = normalizeForm(x);
      if (f && out.indexOf(f) < 0) out.push(f);
    });
    return out.sort();
  }

  function formLabel(form) {
    const f = normalizeForm(form);
    const hit = FORMS.find((x) => x.id === f);
    if (hit) return t(hit.zh, hit.en);
    return f ? t("中" + "一二三四五六"[Number(f) - 1], "Form " + f) : t("未設年級", "No form");
  }

  function normalizeSubjectId(raw) {
    let s = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    s = s.replace(/[()]/g, "").replace(/_+/g, "-");
    if (s === "ECONOMICS") s = "ECON";
    if (s === "ECON" || s === "BAFS") return s;
    const aliases = {
      "ECON-CHI": "ECON-CHI", "ECONCHI": "ECON-CHI", "ECON-CHIN": "ECON-CHI", "ECONCHIN": "ECON-CHI", "ECON-CHINESE": "ECON-CHI",
      "ECON-ENG": "ECON-ENG", "ECONENG": "ECON-ENG", "ECON-ENGLISH": "ECON-ENG",
      "BAFS-CHI": "BAFS-CHI", "BAFSCHI": "BAFS-CHI", "BAFS-CHIN": "BAFS-CHI", "BAFSCHIN": "BAFS-CHI", "BAFS-CHINESE": "BAFS-CHI",
      "BAFS-ENG": "BAFS-ENG", "BAFSENG": "BAFS-ENG", "BAFS-ENGLISH": "BAFS-ENG",
      "BF": "BF", "BUS-FUND": "BF", "BUSFUND": "BF",
      "BUSINESS-FUNDAMENTALS": "BF", "BUSINESSFUNDAMENTALS": "BF", "BUSINESSFUND": "BF"
    };
    if (aliases[s]) return aliases[s];
    return SUBJECTS.some((x) => x.id === s) ? s : "";
  }

  function normalizeSubjects(raw) {
    const ids = Array.isArray(raw) ? raw : String(raw || "").split(/[,+\s]+/);
    const out = [];
    ids.forEach((x) => {
      const id = normalizeSubjectId(x);
      if (id && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  }

  function subjectsForForm(form) {
    const f = normalizeForm(form);
    if (f === "3") return SUBJECTS.filter((s) => s.id === "BF");
    if (f === "4" || f === "5" || f === "6") return SUBJECTS.filter((s) => s.id !== "BF");
    return SUBJECTS.slice();
  }

  function subjectAllowedForForm(subject, form) {
    const id = normalizeSubjectId(subject);
    if (!id) return false;
    const f = normalizeForm(form);
    if (!f) return SUBJECTS.some((s) => s.id === id);
    return subjectsForForm(f).some((s) => s.id === id);
  }

  function clampSubjectsToForm(subjects, form) {
    const allow = subjectsForForm(form).map((s) => s.id);
    const next = normalizeSubjects(subjects).filter((id) => allow.indexOf(id) >= 0);
    if (normalizeForm(form) === "3" && !next.length) return ["BF"];
    return next;
  }

  function normalizeTeachingSlots(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const seen = {};
    list.forEach((row) => {
      const form = normalizeForm(row && row.form);
      const subject = normalizeSubjectId(row && row.subject);
      if (!form || !subject || !subjectAllowedForForm(subject, form)) return;
      const key = form + "|" + subject;
      if (seen[key]) return;
      seen[key] = true;
      out.push({ form, subject });
    });
    return out.sort((a, b) => (a.form + a.subject).localeCompare(b.form + b.subject));
  }

  function slotsFromLegacy(forms, subjects) {
    const fs = normalizeForms(forms);
    const ss = normalizeSubjects(subjects);
    if (!fs.length && !ss.length) return [];
    const formList = fs.length ? fs : FORMS.map((f) => f.id);
    const out = [];
    formList.forEach((form) => {
      const allow = subjectsForForm(form).map((s) => s.id);
      const subs = ss.length ? ss.filter((id) => allow.indexOf(id) >= 0) : allow;
      subs.forEach((subject) => out.push({ form, subject }));
    });
    return normalizeTeachingSlots(out);
  }

  function teachingSlotsOf(rec) {
    if (!rec) return [];
    if (Array.isArray(rec.slots)) return normalizeTeachingSlots(rec.slots);
    return slotsFromLegacy(rec.forms, rec.subjects);
  }

  function subjectLabel(id) {
    const n = normalizeSubjectId(id);
    const s = SUBJECTS.find((x) => x.id === n);
    if (s) return t(s.zh, s.en);
    if (n === "ECON") return t("經濟 ECON（舊）", "ECON (legacy)");
    if (n === "BAFS") return t("企會財 BAFS（舊）", "BAFS (legacy)");
    return id || "";
  }

  function subjectsLabel(raw) {
    const ids = normalizeSubjects(raw);
    if (!ids.length) return t("未選科目", "No subject");
    return ids.map((id) => subjectLabel(id)).join(" · ");
  }

  function subjectMatches(asgSubj, studentSubs) {
    const asg = normalizeSubjectId(asgSubj) || "ECON";
    const mine = normalizeSubjects(studentSubs);
    if (!mine.length) return true;
    if (mine.indexOf(asg) >= 0) return true;
    const econ = asg === "ECON" || asg === "ECON-CHI" || asg === "ECON-ENG";
    const bafs = asg === "BAFS" || asg === "BAFS-CHI" || asg === "BAFS-ENG";
    if (econ && (asg === "ECON" || mine.indexOf("ECON") >= 0)) return true;
    if (bafs && (asg === "BAFS" || mine.indexOf("BAFS") >= 0)) return true;
    return false;
  }

  function asgForm(a) {
    return normalizeForm(a && a.form);
  }

  function studentCanAccess(a, me) {
    if (!a) return false;
    const form = asgForm(a);
    const sf = formOfStno(me && me.stno);
    if (form && sf && form !== sf) return false;
    return subjectMatches(a.subject, me && me.subjects);
  }

  function readSubjectPicks(prefix) {
    const ids = [];
    SUBJECTS.forEach((s) => {
      const box = $(prefix + "-" + s.id.toLowerCase());
      if (box && box.checked) ids.push(s.id);
    });
    return ids;
  }

  function subjectPickHtml(prefix, selected, form) {
    const ids = normalizeSubjects(selected);
    const list = subjectsForForm(form);
    return '<div class="subj-picks">' +
      list.map((s) =>
        '<label class="chk"><input type="checkbox" id="' + prefix + "-" + s.id.toLowerCase() + '"' +
        (ids.indexOf(s.id) >= 0 ? " checked" : "") + "> " + t(s.zh, s.en) + "</label>"
      ).join("") +
    "</div>";
  }

  function formPickHtml(prefix, selected) {
    const ids = normalizeForms(selected);
    return '<div class="subj-picks">' +
      FORMS.map((f) =>
        '<label class="chk"><input type="checkbox" id="' + prefix + "-form-" + f.id + '"' +
        (ids.indexOf(f.id) >= 0 ? " checked" : "") + "> " + t(f.zh, f.en) + "</label>"
      ).join("") +
    "</div>";
  }

  function readFormPicks(prefix) {
    return FORMS.map((f) => f.id).filter((id) => {
      const box = $(prefix + "-form-" + id);
      return box && box.checked;
    });
  }

  function scopePickHtml(prefix, slots) {
    const picked = normalizeTeachingSlots(slots);
    const on = {};
    picked.forEach((s) => { on[s.form + "|" + s.subject] = true; });
    return '<div class="scope-grid">' + FORMS.map((f) =>
      '<fieldset class="scope-form"><legend>' + t(f.zh, f.en) + "</legend>" +
      subjectsForForm(f.id).map((s) =>
        '<label class="chk"><input type="checkbox" id="' + prefix + "-" + f.id + "-" + s.id.toLowerCase() + '"' +
        (on[f.id + "|" + s.id] ? " checked" : "") + "> " + t(s.zh, s.en) + "</label>"
      ).join("") +
      "</fieldset>"
    ).join("") + "</div>";
  }

  function readScopePicks(prefix) {
    const slots = [];
    FORMS.forEach((f) => {
      subjectsForForm(f.id).forEach((s) => {
        const box = $(prefix + "-" + f.id + "-" + s.id.toLowerCase());
        if (box && box.checked) slots.push({ form: f.id, subject: s.id });
      });
    });
    return normalizeTeachingSlots(slots);
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(String(hex || "").length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function bytesToHex(u8) {
    return [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function timingEqual(a, b) {
    const x = String(a || "");
    const y = String(b || "");
    if (x.length !== y.length) return false;
    let n = 0;
    for (let i = 0; i < x.length; i++) n |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return n === 0;
  }

  async function hashPassword(password, saltHex) {
    const enc = new TextEncoder();
    const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt,
      iterations: 120000,
      hash: "SHA-256"
    }, key, 256);
    return { salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)) };
  }

  function loadLocalAccounts() {
    try {
      const list = JSON.parse(localStorage.getItem(ACC_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveLocalAccounts(list) {
    localStorage.setItem(ACC_KEY, JSON.stringify(list));
  }

  function getSession() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || "null");
      if (!raw || !raw.token) return null;
      if (raw.role === "teacher") {
        if (String(raw.account || raw.stno || "").trim().toLowerCase() === "chunsansamwong") {
          raw.account = "Sam";
          setSession(raw);
        }
        return raw;
      }
      if (/^\d{4}$/.test(raw.stno)) return raw;
    } catch {}
    return null;
  }

  function setSession(sess) {
    try {
      const json = JSON.stringify(sess);
      sessionStorage.setItem(SESSION_KEY, json);
      localStorage.setItem(SESSION_KEY, json);
    } catch {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  function accountStno() {
    const me = getSession();
    return me && me.role !== "teacher" && /^\d{4}$/.test(me.stno) ? me.stno : "";
  }

  function stnoMismatchMsg(got, expected) {
    return t(
      "紙上的學號是 " + stnoLabel(got) + "，與此帳戶 " + stnoLabel(expected) + " 不符，不能提交。",
      "The sheet class no. is " + stnoLabel(got) + ", which does not match this account " + stnoLabel(expected) + ". Submission blocked."
    );
  }

  function defaultState() {
    return { schoolName: "HTMS", assignments: [], mcSubmissions: [], pdfSubmissions: [], writtenScores: [], files: [], classLists: [] };
  }

  function stateStorageKey() {
    if (getRole() === "teacher") {
      const me = teacherAccount();
      if (me) return LS_KEY + ":t:" + me;
    }
    return LS_KEY;
  }

  function loadState() {
    try {
      const key = stateStorageKey();
      let stored = localStorage.getItem(key);
      if ((stored == null || stored === "null") && getRole() === "teacher") {
        const fallbacks = [];
        if (teacherAccount() === "sam") fallbacks.push(LS_KEY + ":t:chunsansamwong");
        if (key !== LS_KEY) fallbacks.push(LS_KEY);
        for (let i = 0; i < fallbacks.length; i++) {
          stored = localStorage.getItem(fallbacks[i]);
          if (stored != null && stored !== "null") break;
        }
      }
      const raw = JSON.parse(stored || "null");
      if (!raw || typeof raw !== "object") return defaultState();
      return isolateTeacherState({
        schoolName: raw.schoolName || "HTMS",
        assignments: Array.isArray(raw.assignments) ? raw.assignments : [],
        mcSubmissions: Array.isArray(raw.mcSubmissions) ? raw.mcSubmissions : [],
        pdfSubmissions: Array.isArray(raw.pdfSubmissions) ? raw.pdfSubmissions : [],
        writtenScores: Array.isArray(raw.writtenScores) ? raw.writtenScores : [],
        files: Array.isArray(raw.files) ? raw.files : [],
        classLists: getRole() === "teacher" && Array.isArray(raw.classLists) ? raw.classLists : []
      });
    } catch {
      return defaultState();
    }
  }

  function saveState(next) {
    const out = getRole() === "teacher" ? isolateTeacherState(next || state) : (next || state);
    localStorage.setItem(stateStorageKey(), JSON.stringify(out));
  }

  function getRole() {
    try {
      const sess = getSession();
      if (sess && sess.role === "teacher") return "teacher";
      const r = sessionStorage.getItem(ROLE_KEY) || localStorage.getItem(ROLE_KEY);
      if (r === "student" && sess && sess.role !== "teacher") return "student";
    } catch {}
    return null;
  }

  function setRole(role) {
    try {
      sessionStorage.setItem(ROLE_KEY, role);
      localStorage.setItem(ROLE_KEY, role);
    } catch {}
  }

  function clearRole() {
    try {
      sessionStorage.removeItem(ROLE_KEY);
      localStorage.removeItem(ROLE_KEY);
    } catch {}
  }

  function stripKey(a) {
    const out = {
      id: a.id,
      title: a.title,
      subject: a.subject,
      form: normalizeForm(a.form),
      n: a.n,
      open: a.open,
      paperOnly: !!a.paperOnly,
      hasMc: a.hasMc !== false,
      hasWritten: !!a.hasWritten,
      submissionOnly: !!a.submissionOnly,
      workType: asgWorkType(a) || "",
      workNo: asgWorkNo(a),
      writtenMax: a.writtenMax,
      writtenN: a.writtenN,
      writtenEach: a.writtenEach,
      writtenParts: writtenPartsOf(a),
      writtenSource: a.writtenSource || "",
      mcSource: a.mcSource || "",
      answersPublished: !!a.answersPublished,
      scriptsReturned: !!a.scriptsReturned,
      createdAt: a.createdAt
    };
    if (a.answersPublished) {
      out.key = Array.isArray(a.key) ? a.key : [];
      out.mcMarks = Array.isArray(a.mcMarks) ? a.mcMarks : [];
      out.mcMarkEach = a.mcMarkEach;
    }
    return out;
  }

  function cloudSynced(remote) {
    return !!(remote && remote.ok && remote.mode !== "local");
  }

  function dropAssignmentLocals(st, assignmentId) {
    if (!st || !assignmentId) return st;
    const keep = (arr) => (arr || []).filter((x) => !x || x.assignmentId !== assignmentId);
    st.assignments = (st.assignments || []).filter((x) => !x || x.id !== assignmentId);
    st.mcSubmissions = keep(st.mcSubmissions);
    st.pdfSubmissions = keep(st.pdfSubmissions);
    st.writtenScores = keep(st.writtenScores);
    st.files = keep(st.files);
    return st;
  }

  function keepLocalAssignment(asg, remoteIds) {
    if (!asg || !asg.id) return false;
    if (remoteIds.has(asg.id)) return true;
    if (getRole() !== "teacher" || asg.localOnly !== true) return false;
    return assignmentOwner(asg) === teacherAccount();
  }

  function isolateTeacherState(st) {
    if (!st || getRole() !== "teacher") return st;
    const me = teacherAccount();
    if (!me) {
      st.assignments = [];
      st.mcSubmissions = [];
      st.pdfSubmissions = [];
      st.writtenScores = [];
      st.files = [];
      st.classLists = [];
      return st;
    }
    const keepIds = new Set();
    st.assignments = (st.assignments || []).filter((a) => {
      if (!a || !a.id) return false;
      if (assignmentOwner(a) !== me) return false;
      keepIds.add(a.id);
      return true;
    });
    const keep = (arr) => (arr || []).filter((x) => !x || keepIds.has(x.assignmentId));
    st.mcSubmissions = keep(st.mcSubmissions);
    st.pdfSubmissions = keep(st.pdfSubmissions);
    st.writtenScores = keep(st.writtenScores);
    st.files = keep(st.files);
    return st;
  }

  function pruneMapByAssignment(map, keepAsg) {
    [...map.entries()].forEach(([id, item]) => {
      if (item && item.assignmentId && !keepAsg.has(item.assignmentId)) map.delete(id);
    });
  }

  function nextClassLists(local, remoteState) {
    if (getRole() !== "teacher") return [];
    if (remoteState && Array.isArray(remoteState.classLists)) return remoteState.classLists;
    return Array.isArray(local && local.classLists) ? local.classLists : [];
  }

  function mergeState(local, remote) {
    if (!remote || !remote.ok || !remote.state) return local;
    const r = remote.state;
    const byId = (arr) => {
      const m = new Map();
      (arr || []).forEach((x) => m.set(x.id, x));
      return m;
    };
    const followCloud = cloudSynced(remote);
    const remoteIds = new Set((r.assignments || []).map((x) => x && x.id).filter(Boolean));
    const aMap = byId(local.assignments);
    (r.assignments || []).forEach((x) => {
      const old = aMap.get(x.id);
      const incoming = { ...x };
      incoming.paperOnly = incoming.paperOnly === true;
      incoming.localOnly = false;
      if (getRole() === "teacher" && old && Array.isArray(old.key) && old.key.some(Boolean) && (!incoming.key || !incoming.key.some(Boolean))) {
        incoming.key = old.key;
      }
      if (incoming.deadline == null && old && old.deadline) incoming.deadline = old.deadline;
      if (old && old.photoReselects && !incoming.photoReselects) incoming.photoReselects = old.photoReselects;
      if (!old || (incoming.updatedAt || incoming.createdAt || "") >= (old.updatedAt || old.createdAt || "")) {
        aMap.set(incoming.id, incoming);
      }
    });
    if (getRole() === "teacher") {
      const me = teacherAccount();
      [...aMap.entries()].forEach(([id, asg]) => {
        if (!asg || assignmentOwner(asg) !== me) {
          aMap.delete(id);
          return;
        }
        if (followCloud && !remoteIds.has(id) && asg.localOnly !== true) aMap.delete(id);
      });
    } else if (followCloud) {
      [...aMap.entries()].forEach(([id, asg]) => {
        if (!keepLocalAssignment(asg, remoteIds)) aMap.delete(id);
      });
    }
    const keepAsg = new Set(aMap.keys());
    const mcMap = byId(local.mcSubmissions);
    (r.mcSubmissions || []).forEach((x) => {
      const id = x.id || [x.assignmentId, x.stno, x.at, "mc"].join(":");
      const prev = mcMap.get(id);
      if (!prev || (x.at || "") >= (prev.at || "")) mcMap.set(id, { ...x, id });
    });
    const pdfMap = byId(local.pdfSubmissions);
    (r.pdfSubmissions || []).forEach((x) => {
      const id = x.id || [x.assignmentId, x.stno, x.at, "pdf"].join(":");
      const prev = pdfMap.get(id);
      if (!prev || (x.at || "") >= (prev.at || "")) pdfMap.set(id, { ...x, id });
    });
    const wrMap = byId(local.writtenScores);
    (r.writtenScores || []).forEach((x) => {
      const id = x.id || [x.assignmentId, x.stno, x.at, "wr"].join(":");
      const prev = wrMap.get(id);
      if (!prev || (x.at || "") >= (prev.at || "")) wrMap.set(id, { ...x, id });
    });
    const fileMap = byId(local.files);
    (r.files || []).forEach((x) => {
      if (!x || !x.id) return;
      const prev = fileMap.get(x.id) || {};
      const href = cloudFileHref(x.fileUrl || x.url) || cloudFileHref(prev.fileUrl || prev.url);
      fileMap.set(x.id, { ...prev, ...x, fileUrl: href, url: href, kind: x.kind || prev.kind || "" });
    });
    if (followCloud || getRole() === "teacher") {
      pruneMapByAssignment(mcMap, keepAsg);
      pruneMapByAssignment(pdfMap, keepAsg);
      pruneMapByAssignment(wrMap, keepAsg);
      pruneMapByAssignment(fileMap, keepAsg);
    }
    if (followCloud) {
      const remoteFileIds = new Set((r.files || []).map((x) => x && x.id).filter(Boolean));
      const remotePdfIds = new Set((r.pdfSubmissions || []).map((x) => x && x.id).filter(Boolean));
      const remoteMcIds = new Set((r.mcSubmissions || []).map((x) => x && x.id).filter(Boolean));
      [...fileMap.entries()].forEach(([id, f]) => {
        if (!f || remoteFileIds.has(id)) return;
        if (getRole() === "student" && (
          (f.source === "student-upload" && (f.fileUrl || f.url)) ||
          f.source === "teacher-scan" ||
          f.source === "teacher-mark"
        )) {
          fileMap.delete(id);
          return;
        }
        if (getRole() === "teacher") fileMap.delete(id);
      });
      if (getRole() === "student") {
        [...pdfMap.entries()].forEach(([id, s]) => {
          if (s && (s.source === "teacher-scan" || s.source === "teacher-mark") && !remotePdfIds.has(id)) pdfMap.delete(id);
        });
      }
      if (getRole() === "teacher") {
        const remoteWrIds = new Set((r.writtenScores || []).map((x) => x && x.id).filter(Boolean));
        [...pdfMap.entries()].forEach(([id, s]) => {
          if (s && !remotePdfIds.has(id)) pdfMap.delete(id);
        });
        [...mcMap.entries()].forEach(([id, s]) => {
          if (s && !remoteMcIds.has(id)) mcMap.delete(id);
        });
        [...wrMap.entries()].forEach(([id, s]) => {
          if (s && !remoteWrIds.has(id)) wrMap.delete(id);
        });
      }
    }
    return {
      schoolName: r.schoolName || local.schoolName,
      assignments: [...aMap.values()].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
      mcSubmissions: [...mcMap.values()],
      pdfSubmissions: [...pdfMap.values()],
      writtenScores: [...wrMap.values()],
      files: [...fileMap.values()],
      classLists: nextClassLists(local, r)
    };
  }

  function isLocalHost() {
    const h = (typeof location !== "undefined" && location.hostname) ? location.hostname.toLowerCase() : "";
    return h === "localhost" || h === "127.0.0.1";
  }

  function isLocalUiPreview() {
    try {
      const preview = new URLSearchParams(location.search).get("preview") || "";
      if ((preview === "student" || preview === "teacher-results" || preview === "irene-students" || preview === "teachers" || preview === "scan-review") && isLocalHost()) return true;
      const sess = getSession();
      return !!(sess && sess.token === "preview-local");
    } catch {
      return false;
    }
  }

  function apiUrl(query) {
    const origin = (typeof location !== "undefined" && location.origin) ? location.origin : "";
    return origin + "/api/mc" + (query ? "?" + query : "");
  }

  function authHeaders() {
    const headers = { "content-type": "application/json" };
    const sess = getSession();
    if (sess && sess.token) headers["x-mc-session"] = sess.token;
    return headers;
  }

  async function api(payload, method) {
    const headers = authHeaders();
    const opt = { method: method || (payload ? "POST" : "GET"), headers };
    if (payload) opt.body = JSON.stringify(payload);
    const url = payload ? apiUrl() : apiUrl("view=" + (getRole() === "teacher" ? "full" : "open"));
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (ctrl) opt.signal = ctrl.signal;
    const opName = payload ? String(payload.op || "") : "";
    const waitMs = opName.indexOf("uploadFile") === 0 || opName.indexOf("delete") === 0 || opName === "bulkUpdateStudents" || opName === "setClassList" ? 90000 : 15000;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, waitMs) : null;
    try {
      const res = await fetch(url, opt);
      if (res.status === 401 && getRole()) {
        const sess = getSession();
        if (!sess || sess.source !== "local") {
          clearSession();
          clearRole();
          status(t("登入已過期，請重新登入。", "Session expired. Please sign in again."), true);
          renderGate();
        }
      }
      if (!res.ok) throw new Error("api " + res.status);
      return res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function apiPublic(payload) {
    const opt = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    };
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (ctrl) opt.signal = ctrl.signal;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
    try {
      const res = await fetch(apiUrl(), opt);
      let data = null;
      try {
        data = await res.json();
      } catch {}
      if (data && typeof data === "object") {
        if (data.error === "auth") return data;
        if (!res.ok) return { ok: false, error: "server" };
        return data;
      }
      if (!res.ok) return { ok: false, error: "server" };
      return { ok: false, error: "server" };
    } catch {
      return { ok: false, error: "server" };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  let cloudOk = false;

  function applySyncResult(remote, asg) {
    if (remote && remote.error === "forbidden") {
      if (remote.state) {
        state = mergeState(state, remote);
        saveState(state);
      }
      status(t("只能改自己建立的作業。", "You can only change assignments you created."), true);
      return false;
    }
    if (asg) asg.localOnly = !cloudSynced(remote);
    if (cloudSynced(remote)) {
      cloudOk = true;
      syncNote = t("已同步到雲端。學生請按「重新整理作業」或重新進入此頁。",
        "Synced. Students should tap Refresh assignments or reopen this page.");
      status(syncNote);
      return true;
    }
    cloudOk = false;
    syncNote = t("只存在這部電腦。學生用其他手機／電腦看不到這份作業。",
      "Saved on this device only. Students on other devices will not see this assignment.");
    status(syncNote, true);
    return false;
  }

  let lastCloudPullAt = 0;
  const SILENT_PULL_MS = 10 * 60 * 1000;

  async function pullRemote(cur) {
    const role = getRole();
    if (!role) return cur;
    try {
      const remote = await api();
      if (remote && remote.ok) {
        lastCloudPullAt = Date.now();
        cloudOk = remote.mode !== "local";
        if (role === "teacher" && remote.state && Array.isArray(remote.state.accounts)) {
          roster = remote.state.accounts.map(rosterRowFromPublic);
        }
        if (role === "teacher" && Array.isArray(remote.state && remote.state.teachers)) {
          teacherList = remote.state.teachers.slice();
        }
        if (role === "teacher" && remote.state && remote.state.teacher) {
          const sess = getSession();
          if (sess) {
            sess.account = remote.state.teacher.user || sess.account;
            sess.name = remote.state.teacher.name || sess.name || "";
            setSession(sess);
          }
          myTeacherScope = {
            slots: Array.isArray(remote.state.teacher.slots)
              ? normalizeTeachingSlots(remote.state.teacher.slots)
              : slotsFromLegacy(remote.state.teacher.forms, remote.state.teacher.subjects)
          };
        }
        if (role === "student" && remote.state && remote.state.account) {
          const sess = getSession();
          if (sess) {
            sess.stno = remote.state.account.stno || sess.stno;
            sess.subjects = normalizeSubjects(remote.state.account.subjects);
            sess.name = remote.state.account.name || sess.name || "";
            sess.realName = remote.state.account.realName || "";
            setSession(sess);
          }
        }
        return isolateTeacherState(mergeState(cur, remote));
      }
    } catch {}
    cloudOk = false;
    return cur;
  }

  async function refreshCloud(opts) {
    if (isLocalUiPreview()) {
      if (!(opts && opts.silent)) status(t("本機預覽，沒有連雲端。", "Local preview; not connected to the cloud."), true);
      return;
    }
    const silent = !!(opts && opts.silent);
    const quietMs = getRole() === "student" ? 8000 : SILENT_PULL_MS;
    if (silent && lastCloudPullAt && Date.now() - lastCloudPullAt < quietMs) return;
    const before = (state.assignments || []).map((a) => a.id + ":" + (a.updatedAt || a.title || "")).join("|");
    if (!silent) status(t("正在更新作業…", "Updating assignments…"));
    state = await pullRemote(state);
    saveState(state);
    const after = (state.assignments || []).map((a) => a.id + ":" + (a.updatedAt || a.title || "")).join("|");
    if (!silent || before !== after) renderApp();
    if (!silent) {
      if (cloudOk) status(t("作業清單已更新。", "Assignment list updated."));
      else status(t("未能連上雲端，仍顯示這部裝置上的作業。", "Cloud unavailable; showing assignments on this device."), true);
    }
  }

  async function pushRemote(op, body) {
    const role = getRole();
    if (!role) return { ok: false };
    try {
      return await api({ op, ...body });
    } catch (err) {
      const msg = String((err && err.message) || "");
      if (err && err.name === "AbortError") return { ok: false, mode: "local", error: "timeout" };
      if (msg.indexOf("401") >= 0) return { ok: false, error: "auth" };
      return { ok: false, mode: "local", error: "network" };
    }
  }

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(key, blob) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result || "");
        const i = s.indexOf(",");
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function fileHref(rec) {
    return (rec && (rec.fileUrl || rec.url)) || "";
  }

  function cloudFileHref(raw) {
    const href = String(raw || "");
    if (!href || /^blob:|^data:/i.test(href)) return "";
    try {
      const host = new URL(href).hostname || "";
      if (host.indexOf("vercel-storage.com") >= 0 || host.indexOf("blob.vercel-storage.com") >= 0) return href;
    } catch {}
    return "";
  }

  function normUploadName(name) {
    return String(name || "").replace(/\s*p\.\d+\s*$/i, "").replace(/\.[^.]+$/, "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function fileIdFromHref(href) {
    try {
      const path = decodeURIComponent(new URL(String(href || "")).pathname || "");
      const last = path.split("/").filter(Boolean).pop() || "";
      return last.replace(/\.[a-z0-9]+$/i, "");
    } catch {
      return "";
    }
  }

  function isImageOriginal(rec) {
    const name = String((rec && rec.fileName) || "");
    const mime = String((rec && rec.mime) || "");
    return /image\//i.test(mime) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(name);
  }

  function isPdfOriginal(rec) {
    const name = String((rec && rec.fileName) || "");
    const mime = String((rec && rec.mime) || "");
    return /pdf/i.test(mime) || /\.pdf$/i.test(name);
  }

  const SHEET_ACCEPT = ".pdf,application/pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.heif,image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif";

  function isPdfFile(file) {
    if (!file) return false;
    const mime = String(file.type || "").toLowerCase();
    if (mime.indexOf("pdf") >= 0) return true;
    return /\.pdf\s*$/i.test(String(file.name || "").trim());
  }

  function mimeOfFile(file) {
    if (file && file.type && file.type !== "application/octet-stream") return file.type;
    const n = String((file && file.name) || "").trim();
    if (/\.pdf$/i.test(n)) return "application/pdf";
    if (/\.png$/i.test(n)) return "image/png";
    if (/\.jpe?g$/i.test(n)) return "image/jpeg";
    if (/\.webp$/i.test(n)) return "image/webp";
    if (/\.gif$/i.test(n)) return "image/gif";
    if (/\.heic$/i.test(n)) return "image/heic";
    if (/\.heif$/i.test(n)) return "image/heif";
    return (file && file.type) || "";
  }

  function isSheetFile(file) {
    if (!file) return false;
    if (isPdfFile(file)) return true;
    const mime = String(mimeOfFile(file) || "").toLowerCase();
    if (mime.indexOf("image/") === 0 || mime.indexOf("pdf") >= 0) return true;
    return /\.(pdf|png|jpe?g|webp|gif|heic|heif)\s*$/i.test(String(file.name || "").trim());
  }

  function officialFileName(file) {
    const raw = String((file && file.name) || "").replace(/\\/g, "/").split("/").pop() || "";
    return raw.trim();
  }

  function fmtFileSize(n) {
    const b = Number(n) || 0;
    if (b < 1024) return b + " B";
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
    return (b / (1024 * 1024)).toFixed(1) + " MB";
  }

  async function peekFileHead(file, n) {
    if (!file || !file.size) return null;
    try {
      const buf = await file.slice(0, n || 8).arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      return null;
    }
  }

  function headLooksPdf(u8) {
    return !!(u8 && u8.length >= 4 && u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46);
  }

  function headLooksImage(u8) {
    if (!u8 || u8.length < 3) return false;
    if (u8[0] === 0xff && u8[1] === 0xd8) return true;
    if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e) return true;
    if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) return true;
    if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46) return true;
    return false;
  }

  function driveFileHintText() {
    return t(
      "若檔在 Google 雲端硬碟，請先等它下載到電腦（圖示不要是雲朵），或複製到桌面再上載。",
      "If the file is on Google Drive, wait until it is on this computer (no cloud icon), or copy it to the Desktop first."
    );
  }

  async function normalizeOfficialFile(file) {
    if (!file) return { error: "empty" };
    const name = officialFileName(file);
    const size = Number(file.size) || 0;
    if (!size) {
      return { error: "zero", name: name };
    }
    if (size > FILE_MAX) return { error: "too-large", name: name };
    let looksPdf = isPdfFile(file) || /\.pdf$/i.test(name);
    let looksImg = false;
    const mime = String(file.type || mimeOfFile(file) || "").toLowerCase();
    if (mime.indexOf("image/") === 0 || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(name)) looksImg = true;
    if (!looksPdf && !looksImg) {
      const head = await peekFileHead(file, 8);
      if (headLooksPdf(head)) looksPdf = true;
      else if (headLooksImage(head)) looksImg = true;
    }
    if (!looksPdf && !looksImg) {
      const loose = !mime || mime === "application/octet-stream" || mime === "application/x-msdownload" || mime === "application/x-download";
      if (!loose) return { error: "type", name: name };
      const head = await peekFileHead(file, 8);
      if (headLooksPdf(head)) looksPdf = true;
      else if (headLooksImage(head)) looksImg = true;
      else if (/\.pdf/i.test(name)) looksPdf = true;
      else return { error: "type", name: name };
    }
    const outName = name || (looksPdf ? "class-answer.pdf" : "class-answer.jpg");
    const outType = looksPdf ? "application/pdf" : (mime.indexOf("image/") === 0 ? mime : "image/jpeg");
    if (file.name === outName && (file.type === outType || (looksPdf && isPdfFile(file)))) {
      return { file: file, name: outName };
    }
    try {
      const wrapped = new File([file], outName, { type: outType, lastModified: file.lastModified || Date.now() });
      if (wrapped && wrapped.size) return { file: wrapped, name: outName };
    } catch {}
    return { file: file, name: outName };
  }

  async function confirmOfficialAnswerPreview(files) {
    const urls = files.map((f) => URL.createObjectURL(f));
    const items = files.map((f, i) => {
      const name = officialFileName(f) || ("class-answer-" + (i + 1));
      const pdf = isPdfFile(f) || /\.pdf$/i.test(name) || String(f.type || "").toLowerCase().indexOf("pdf") >= 0;
      const body = pdf
        ? '<iframe class="official-prev" src="' + urls[i] + '#toolbar=0" title="' + escapeHtml(name) + '"></iframe>'
        : '<img class="official-prev-img" src="' + urls[i] + '" alt="">';
      return '<div class="official-prev-wrap"><span class="official-prev-meta">' +
        escapeHtml(name) + " · " + fmtFileSize(f.size) + "</span>" + body + "</div>";
    }).join("");
    try {
      return await appConfirm(
        "<span>" + t("確認上載這份全班答案卷？確認後才會存到雲端。", "Upload this class answer script? It is saved to the cloud only after you confirm.") + "</span>" + items,
        {
          html: true,
          preview: true,
          wide: true,
          ok: t("確認上載", "Confirm upload"),
          cancel: t("取消", "Cancel")
        }
      );
    } finally {
      urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
    }
  }

  function canvasToJpegBlob(canvas, quality) {
    return new Promise((resolve) => {
      if (canvas.toBlob) {
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
        return;
      }
      try {
        const data = canvas.toDataURL("image/jpeg", quality);
        const bin = atob((data.split(",")[1] || ""));
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: "image/jpeg" }));
      } catch {
        resolve(null);
      }
    });
  }

  async function canvasToPageFile(canvas, baseName, page, total) {
    const blob = await canvasToJpegBlob(canvas, 0.88);
    if (!blob) return null;
    const stem = String(baseName || "sheet").replace(/\.[^.]+$/, "") || "sheet";
    const name = total > 1 ? stem + "-p" + page + ".jpg" : stem + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  }

  async function decodeImageFile(file) {
    if (typeof createImageBitmap === "function") {
      try {
        return await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch {}
      try {
        return await createImageBitmap(file);
      } catch {}
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("image"));
        el.src = url;
      });
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function drawImageToCanvas(img) {
    const w = img.width || img.naturalWidth || 0;
    const h = img.height || img.naturalHeight || 0;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0);
    if (img.close) img.close();
    return canvas;
  }

  async function fileForCloud(file) {
    if (!file || isPdfFile(file)) return file;
    try {
      const img = await decodeImageFile(file);
      let canvas = fitCanvas(drawImageToCanvas(img), 2400);
      let q = 0.82;
      let blob = await canvasToJpegBlob(canvas, q);
      while (blob && blob.size > FILE_MAX && q > 0.45) {
        q -= 0.1;
        blob = await canvasToJpegBlob(canvas, q);
      }
      while (blob && blob.size > FILE_MAX && canvas.width > 900) {
        canvas = fitCanvas(canvas, Math.round(canvas.width * 0.75));
        blob = await canvasToJpegBlob(canvas, 0.7);
      }
      if (blob && blob.size && blob.size <= FILE_MAX) {
        const name = String(file.name || "sheet").replace(/\.[^.]+$/, "") + ".jpg";
        return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
      }
      return file;
    } catch {
      return file;
    }
  }

  async function pushFileBinary(rec, file) {
    const sess = getSession();
    if (!(sess && sess.token) || !file || !file.size || file.size > FILE_BINARY_MAX) {
      return { ok: false, error: "upload" };
    }
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 60000) : null;
    try {
      const res = await fetch((typeof location !== "undefined" ? location.origin : "") + "/api/mc-file", {
        method: "POST",
        headers: {
          "content-type": (file && file.type) || rec.mime || "application/octet-stream",
          "x-mc-session": sess.token,
          "x-mc-id": rec.id,
          "x-mc-assignment": rec.assignmentId,
          "x-mc-stno": rec.stno || "",
          "x-mc-name": encodeURIComponent(rec.fileName || file.name || ""),
          "x-mc-mime": rec.mime || file.type || "",
          "x-mc-kind": rec.kind || "",
          "x-mc-source": rec.source || "",
          "x-mc-batch": rec.batchId || "",
          "x-mc-at": rec.at || ""
        },
        body: file,
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) return { ok: false, error: "upload" };
      return await res.json();
    } catch {
      return { ok: false, error: "upload" };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function pushFileToCloud(rec, file) {
    const meta = {
      id: rec.id,
      assignmentId: rec.assignmentId,
      stno: rec.stno,
      fileName: rec.fileName,
      mime: rec.mime,
      source: rec.source || "",
      kind: fileKindOf(rec) || rec.kind || "",
      batchId: rec.batchId || "",
      at: rec.at || "",
      late: !!rec.late
    };
    if (file.size <= FILE_POST_MAX) {
      const data = await fileToBase64(file);
      return pushRemote("uploadFile", { ...meta, data });
    }
    const total = Math.ceil(file.size / FILE_CHUNK);
    const parts = [];
    for (let i = 0; i < total; i++) {
      status(t("正在上載原件… ", "Uploading original… ") + (i + 1) + "/" + total);
      const slice = file.slice(i * FILE_CHUNK, Math.min(file.size, (i + 1) * FILE_CHUNK));
      const data = await fileToBase64(slice);
      const remote = await pushRemote("uploadFilePart", {
        id: rec.id,
        assignmentId: rec.assignmentId,
        stno: rec.stno,
        index: i,
        total,
        data
      });
      if (!remote || !remote.ok || !remote.url) return remote || { ok: false, error: "upload" };
      parts.push(remote.url);
    }
    return pushRemote("uploadFileFinish", { ...meta, total, parts, size: file.size });
  }

  let blobPutMod = null;
  function withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(function () { reject(new Error("timeout")); }, ms);
      promise.then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
    });
  }

  async function loadBlobPut() {
    if (blobPutMod) return blobPutMod.put || null;
    const urls = [
      "https://esm.sh/@vercel/blob@2.8.0/client?bundle",
      "https://cdn.jsdelivr.net/npm/@vercel/blob@2.8.0/+esm"
    ];
    for (let i = 0; i < urls.length; i++) {
      try {
        const mod = await withTimeout(import(urls[i]), 4000);
        if (mod && typeof mod.put === "function") {
          blobPutMod = mod;
          return mod.put;
        }
      } catch {}
    }
    blobPutMod = {};
    return null;
  }

  async function putBlobOfficial(pathname, file, clientToken) {
    try {
      const put = await loadBlobPut();
      if (!put) return "";
      const out = await put(pathname, file, {
        access: "private",
        token: clientToken,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: (file && file.type) || "application/octet-stream"
      });
      return (out && out.url) || "";
    } catch {
      return "";
    }
  }

  async function putBlobPrivate(pathname, file, clientToken) {
    const mime = (file && file.type) || "application/octet-stream";
    const url = "https://vercel.com/api/blob/?" + new URLSearchParams({ pathname }).toString();
    const versions = ["12", "10", "7"];
    const storeId = String(clientToken || "").split("_")[3] || "x";
    for (let v = 0; v < versions.length; v++) {
      try {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 300000) : null;
        const res = await fetch(url, {
          method: "PUT",
          headers: {
            authorization: "Bearer " + clientToken,
            "x-api-version": versions[v],
            "x-content-type": mime,
            "x-vercel-blob-access": "private",
            "x-api-blob-request-id": storeId + ":" + Date.now() + ":" + Math.random().toString(16).slice(2)
          },
          body: file,
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) continue;
        const json = await res.json();
        if (json && json.url) return json.url;
      } catch {}
    }
    return "";
  }

  async function putBlobClient(pathname, file, clientToken) {
    let url = await putBlobOfficial(pathname, file, clientToken);
    if (!url) url = await putBlobPrivate(pathname, file, clientToken);
    return url;
  }

  async function pushFileViaBlobToken(rec, file) {
    status(t("正在上載原件到雲端…", "Uploading original to the cloud…"));
    const tok = await pushRemote("blobToken", {
      id: rec.id,
      assignmentId: rec.assignmentId,
      stno: rec.stno,
      fileName: rec.fileName,
      mime: rec.mime,
      source: rec.source || "",
      kind: rec.kind || ""
    });
    if (!tok || !tok.clientToken || !tok.pathname) return tok || { ok: false, error: "upload" };
    const url = await putBlobClient(tok.pathname, file, tok.clientToken);
    if (!url) return { ok: false, error: "upload" };
    const saved = await pushRemote("registerFile", {
      id: rec.id,
      assignmentId: rec.assignmentId,
      stno: rec.stno,
      fileName: rec.fileName,
      mime: rec.mime,
      source: rec.source || "",
      kind: rec.kind || "",
      batchId: rec.batchId || "",
      at: rec.at || "",
      late: !!rec.late,
      url
    });
    if (saved && saved.ok === false && !saved.url) return { ok: false, error: (saved && saved.error) || "upload" };
    return { ok: true, url: (saved && saved.url) || url };
  }

  function fileKindOf(rec) {
    if (!rec) return "";
    if (rec.kind === "written" || rec.kind === "pdf") return "written";
    if (rec.kind === "mc") {
      const asg = rec.assignmentId
        ? (state.assignments || []).find((a) => a && a.id === rec.assignmentId)
        : null;
      if (asg && !asgHasMc(asg)) return "written";
      return "mc";
    }
    if (rec.kind === "mark" || rec.source === "teacher-mark") return "mark";
    if (rec.kind === "official" || rec.source === "official-answer") return "official";
    return "";
  }

  function fileKindLabel(kind) {
    if (kind === "written" || kind === "pdf") return t("作答紙", "written sheet");
    if (kind === "mc") return t("MC 紙", "MC sheet");
    if (kind === "mark") return t("老師批改", "teacher mark");
    if (kind === "official") return t("全班答案卷", "class answer script");
    return "";
  }

  function writtenScriptStudentCount(asg) {
    if (!asg) return 0;
    const ids = new Set();
    (state.pdfSubmissions || []).forEach((s) => {
      if (s && s.assignmentId === asg.id && s.stno) ids.add(String(s.stno));
    });
    (state.files || []).forEach((f) => {
      if (!f || f.assignmentId !== asg.id || !f.stno) return;
      if (f.source !== "student-upload") return;
      if (fileKindOf(f) !== "written") return;
      ids.add(String(f.stno));
    });
    return ids.size;
  }

  function isTeacherReturnSource(s) {
    return s === "teacher-scan" || s === "teacher-mark";
  }

  function isOfficialAnswerSource(s) {
    return s === "official-answer";
  }

  function studentScriptRecs(assignmentId, stno) {
    return assignmentFileRecords(assignmentId, stno).filter((r) => {
      const s = r.source || "";
      return !isTeacherReturnSource(s) && !isOfficialAnswerSource(s) && s !== "sim-scan";
    });
  }

  function markableScriptRecs(assignmentId, stno) {
    return assignmentFileRecords(assignmentId, stno).filter((r) => {
      const s = r.source || "";
      if (isOfficialAnswerSource(s) || s === "teacher-mark" || s === "sim-scan") return false;
      return true;
    });
  }

  function officialAnswerRecs(assignmentId) {
    return assignmentFileRecords(assignmentId).filter((r) => isOfficialAnswerSource(r.source));
  }

  function returnRecPageNum(name) {
    const m = /-p(\d+)(?:\.[^.]+)?$/i.exec(String(name || "")) || /\bp\.?\s*(\d+)\b/i.exec(String(name || ""));
    return m ? Number(m[1]) : null;
  }

  function sortTeacherReturnRecs(recs) {
    return (recs || []).slice().sort((a, b) => {
      const c = String(a.at || "").localeCompare(String(b.at || ""));
      if (c) return c;
      const pa = returnRecPageNum(a.fileName);
      const pb = returnRecPageNum(b.fileName);
      if (pa != null && pb != null && pa !== pb) return pa - pb;
      return String(a.fileName || "").localeCompare(String(b.fileName || ""), undefined, { numeric: true });
    });
  }

  function teacherReturnBatchKey(rec) {
    if (!rec) return "";
    if (rec.batchId) return "b:" + String(rec.batchId);
    const name = String(rec.fileName || "")
      .replace(/-p\d+(?:\.[^.]+)?$/i, "")
      .replace(/\s*p\.?\s*\d+\s*$/i, "")
      .replace(/\.[^.]+$/, "")
      .trim();
    return name ? "n:" + name : "t:" + String(rec.at || "").slice(0, 16);
  }

  const SCAN_BATCH_GAP_MS = 30 * 60 * 1000;

  function latestScanBatch(scans) {
    const sorted = sortTeacherReturnRecs(scans);
    if (!sorted.length) return [];
    const newest = sorted[sorted.length - 1];
    const key = teacherReturnBatchKey(newest);
    const same = sorted.filter((r) => teacherReturnBatchKey(r) === key);
    if (same.length > 1 || (newest && newest.batchId)) return same;
    const out = [];
    let prev = Date.parse(newest.at) || 0;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const t = Date.parse(sorted[i].at) || 0;
      if (out.length && Number.isFinite(prev) && Number.isFinite(t) && prev - t > SCAN_BATCH_GAP_MS) break;
      out.unshift(sorted[i]);
      prev = t;
    }
    return out;
  }

  function latestTeacherReturnRecs(assignmentId, stno) {
    const marked = sortTeacherReturnRecs(
      assignmentFileRecords(assignmentId, stno).filter((r) => isTeacherReturnSource(r.source))
    );
    if (!marked.length) return [];
    const marks = marked.filter((r) => r.source === "teacher-mark");
    if (marks.length) return [marks[marks.length - 1]];
    return latestScanBatch(marked.filter((r) => r.source === "teacher-scan"));
  }

  function latestTeacherReturnRec(assignmentId, stno) {
    const list = latestTeacherReturnRecs(assignmentId, stno);
    return list.length ? list[list.length - 1] : null;
  }

  function returnedScriptRecs(assignmentId, stno) {
    return officialAnswerRecs(assignmentId).concat(latestTeacherReturnRecs(assignmentId, stno));
  }

  async function persistSubmissionFile(rec, file) {
    if (!rec || !file) return rec;
    const upload = await fileForCloud(file);
    rec.fileName = rec.fileName || upload.name || file.name || "";
    rec.mime = mimeOfFile(upload) || mimeOfFile(file) || rec.mime || "";
    if (upload !== file && upload.type === "image/jpeg") {
      rec.fileName = String(rec.fileName || "sheet").replace(/\.[^.]+$/, "") + ".jpg";
      rec.mime = "image/jpeg";
    }
    try { await idbPut("file:" + rec.id, upload); } catch {}
    const sess = getSession();
    if (!(sess && sess.token)) {
      rec.fileError = "local";
      return rec;
    }
    if (!upload.size) {
      rec.fileError = "empty";
      return rec;
    }
    if (upload.size > FILE_MAX) {
      rec.fileError = "too-large";
      return rec;
    }
    try {
      let remote = null;
      if (upload.size <= FILE_BINARY_MAX) remote = await pushFileBinary(rec, upload);
      if (!(remote && remote.url)) remote = await pushFileViaBlobToken(rec, upload);
      if (!(remote && remote.url) && upload.size <= FILE_MAX) remote = await pushFileToCloud(rec, upload);
      if (remote && cloudFileHref(remote.url)) {
        rec.fileUrl = cloudFileHref(remote.url);
        rec.url = rec.fileUrl;
        rec.fileError = "";
      } else {
        rec.fileUrl = "";
        rec.url = "";
        rec.fileError = (remote && remote.error) || "upload";
      }
    } catch {
      rec.fileError = "upload";
    }
    return rec;
  }

  const STUDENT_ORIG_KEEP = 6;
  const STUDENT_ORIG_FILE_MAX = 6;

  function originalBatchKey(rec) {
    if (!rec) return "";
    if (rec.batchId) return String(rec.batchId);
    const name = String(rec.fileName || "").replace(/\s*p\.\d+\s*$/i, "").replace(/\.[^.]+$/, "");
    return [rec.kind || "", String(rec.at || "").slice(0, 16), name].join("|");
  }

  function latestStudentOriginals(recs, keep) {
    const n = keep || STUDENT_ORIG_KEEP;
    const mine = (recs || []).filter((f) => f && f.source === "student-upload");
    const batches = new Map();
    mine.forEach((f) => {
      const k = originalBatchKey(f);
      if (!batches.has(k)) batches.set(k, { at: f.at || "", ids: [] });
      const b = batches.get(k);
      if ((f.at || "") > b.at) b.at = f.at || "";
      b.ids.push(f.id);
    });
    const keepIds = new Set(
      [...batches.values()].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, n).flatMap((b) => b.ids)
    );
    return mine.filter((f) => keepIds.has(f.id)).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  }

  function pruneStudentOriginals(files, assignmentId, stno) {
    const extra = new Set();
    const consider = (s) => {
      if (!s || s.assignmentId !== assignmentId || String(s.stno) !== String(stno)) return;
      if (s.fileId) extra.add(String(s.fileId));
      if (Array.isArray(s.fileIds)) s.fileIds.forEach((id) => { if (id) extra.add(String(id)); });
    };
    (state.mcSubmissions || []).forEach(consider);
    (state.pdfSubmissions || []).forEach(consider);
    const keep = new Set(
      latestStudentOriginals(
        (files || []).filter((f) => f && f.assignmentId === assignmentId && String(f.stno) === String(stno)),
        STUDENT_ORIG_KEEP
      ).map((f) => String(f.id))
    );
    extra.forEach((id) => keep.add(id));
    return (files || []).filter((f) => {
      if (!f || f.source !== "student-upload") return true;
      if (f.assignmentId !== assignmentId || String(f.stno) !== String(stno)) return true;
      return keep.has(String(f.id));
    });
  }

  function upsertFileMeta(state, rec) {
    if (!state.files) state.files = [];
    if (!rec || !rec.id) return;
    const href = fileHref(rec);
    const next = { ...rec, fileUrl: href, url: href, kind: fileKindOf(rec) || rec.kind || "" };
    const i = state.files.findIndex((s) => s.id && s.id === rec.id);
    if (i >= 0) state.files[i] = { ...state.files[i], ...next };
    else state.files.push(next);
  }

  async function storeOriginalUpload(assignment, file, kind, stno, batch) {
    if (!assignment || !file || !stno) return null;
    const at = (batch && batch.at) || new Date().toISOString();
    const rec = {
      id: uid(),
      assignmentId: assignment.id,
      stno,
      fileName: file.name || (kind === "written" ? "written.png" : "mc.png"),
      mime: mimeOfFile(file),
      source: "student-upload",
      kind: kind === "written" ? "written" : "mc",
      batchId: (batch && batch.id) || at,
      at,
      late: asgDeadlinePassed(assignment)
    };
    await persistSubmissionFile(rec, file);
    if (cloudFileHref(fileHref(rec))) upsertFileMeta(state, rec);
    return rec;
  }

  async function saveStudentOriginals(assignment, files, source) {
    const me = getSession();
    if (getRole() !== "student" || !me || !me.stno || !files || !files.length) return [];
    const kind = (source === "written" || !asgHasMc(assignment)) ? "written" : "mc";
    const batch = { id: uid(), at: new Date().toISOString() };
    const out = [];
    status(t("正在保存原件…", "Saving original…"));
    for (let i = 0; i < files.length; i++) {
      const rec = await storeOriginalUpload(assignment, files[i], kind, me.stno, batch);
      if (rec) out.push({ file: files[i], rec });
    }
    state.files = pruneStudentOriginals(state.files, assignment.id, me.stno);
    saveState(state);
    return out;
  }

  function studentOriginalRecords(assignmentId) {
    return (state.files || []).filter((f) => (
      f &&
      f.source === "student-upload" &&
      f.assignmentId === assignmentId &&
      String(f.stno) === String(accountStno())
    ));
  }

  let origPickSkip = new Set();
  let holdRemotePullUntil = 0;

  function recRefsDropped(s, drop) {
    if (!s || !drop || !drop.size) return false;
    if (drop.has(String(s.id)) || (s.fileId && drop.has(String(s.fileId)))) return true;
    return Array.isArray(s.fileIds) && s.fileIds.some((id) => drop.has(String(id)));
  }

  function dropLocalStudentFiles(ids) {
    const drop = new Set((ids || []).filter(Boolean).map(String));
    if (!drop.size) return;
    state.files = (state.files || []).filter((f) => !f || !drop.has(String(f.id)));
    const droppedPairs = new Set();
    state.mcSubmissions = (state.mcSubmissions || []).filter((s) => {
      if (!s) return true;
      if (s.source === "teacher-mark") return !drop.has(String(s.id));
      if (recRefsDropped(s, drop)) return false;
      return true;
    });
    state.pdfSubmissions = (state.pdfSubmissions || []).filter((s) => {
      if (!s) return true;
      if (s.source === "teacher-mark") return !drop.has(String(s.id));
      if (recRefsDropped(s, drop)) {
        if (s.source === "student-upload") droppedPairs.add(String(s.assignmentId) + "|" + String(s.stno));
        return false;
      }
      return true;
    });
    if (droppedPairs.size) {
      state.writtenScores = (state.writtenScores || []).filter((s) => {
        if (!s) return true;
        return !droppedPairs.has(String(s.assignmentId) + "|" + String(s.stno));
      });
    }
    drop.forEach((id) => {
      origPickSkip.delete(String(id));
      idbDel("file:" + id);
      idbDel("pdf:" + id);
    });
  }

  async function deleteStudentOriginals(assignment, fileId) {
    if (!assignment || !studentCanDeleteOriginals(assignment)) {
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    if (!window.confirm(t(
      "確定刪除？刪後可在上鎖前重新上載。",
      "Delete? You can upload again before the teacher locks the assignment."
    ))) return;
    status(t("正在刪除…", "Deleting…"));
    const remote = await pushRemote("deleteStudentOriginals", {
      assignmentId: assignment.id,
      id: fileId || ""
    });
    if (!remote || remote.ok === false) {
      const err = remote && remote.error;
      if (err === "missing" && fileId) {
        dropLocalStudentFiles([fileId]);
        saveState(state);
        renderApp();
        status(t("已刪除，可重新上載。", "Deleted. You may upload again."));
        return;
      }
      studentNotice(studentDeleteFailText(err, assignment), true);
      return;
    }
    const deleted = Array.isArray(remote.deleted)
      ? remote.deleted.filter(Boolean)
      : (fileId ? [fileId] : studentOriginalRecords(assignment.id).map((f) => f.id));
    dropLocalStudentFiles(deleted);
    if (remote.state) state = mergeState(state, remote);
    saveState(state);
    renderApp();
    status(t("已刪除，可重新上載。", "Deleted. You may upload again."));
  }

  async function deleteTeacherMarkedFile(assignment, fileId) {
    if (getRole() !== "teacher" || !assignment || !fileId) return;
    const rec = assignmentFileRecords(assignment.id).find((f) => f && f.id === fileId)
      || (state.files || []).find((f) => f && f.id === fileId && f.source === "teacher-mark")
      || (state.files || []).find((f) => f && f.id === fileId);
    if (!rec || rec.source !== "teacher-mark") {
      status(t("只能刪除老師批改檔，學生原件不會刪。", "Only teacher-marked files can be deleted. Student originals are kept."), true);
      return;
    }
    if (!window.confirm(t(
      "確定刪除這份老師批改檔？學生上載的原件不會被刪除。",
      "Delete this teacher-marked file? The student’s uploaded originals will not be deleted."
    ))) return;
    status(t("正在刪除批改檔…", "Deleting marked file…"));
    scoresOpenStno = rec.stno || scoresOpenStno;
    const remote = await pushRemote("deleteTeacherMark", {
      assignmentId: assignment.id,
      id: fileId
    });
    const deleted = Array.isArray(remote && remote.deleted) && remote.deleted.length
      ? remote.deleted
      : [fileId];
    if (!remote || remote.ok === false) {
      if (remote && remote.error === "missing") {
        dropLocalStudentFiles(deleted);
        saveState(state);
        renderApp();
        status(t("已刪除老師批改檔。", "Teacher-marked file deleted."));
        return;
      }
      status(t("未能刪除。請檢查網絡後再試。", "Could not delete. Check the network and try again."), true);
      return;
    }
    if (remote.state) state = mergeState(state, remote);
    dropLocalStudentFiles(deleted);
    saveState(state);
    renderApp();
    status(t("已刪除老師批改檔。學生原件仍在。", "Teacher-marked file deleted. Student originals are still there."));
  }

  function isTeacherDeletableOriginal(rec) {
    const src = rec && rec.source;
    if (src === "teacher-mark" || isOfficialAnswerSource(src) || src === "web") return false;
    return src === "student-upload" || src === "teacher-scan" || src === "sim-scan" || !src;
  }

  function selectedOrigIdsFrom(host, stno) {
    const det = (host && stno)
      ? host.querySelector('.stu-detail[data-stno="' + String(stno).replace(/"/g, "") + '"]')
      : null;
    const root = det || host;
    if (!root) return [];
    const scope = (det && det.querySelector(".stu-orig")) || root;
    const ids = [];
    scope.querySelectorAll("input[data-merge-file]").forEach((inp) => {
      if (inp.checked) ids.push(inp.getAttribute("data-merge-file"));
    });
    return ids.filter(Boolean);
  }

  function findOriginalRecById(assignment, stno, id) {
    const pools = [
      markableScriptRecs(assignment && assignment.id, stno),
      assignmentFileRecords(assignment && assignment.id, stno),
      assignmentFileRecords(assignment && assignment.id),
      state.files || [],
      state.pdfSubmissions || [],
      state.mcSubmissions || []
    ];
    for (let p = 0; p < pools.length; p++) {
      const rec = (pools[p] || []).find((r) => r && (
        sameRecId(r.id, id) ||
        sameRecId(r.fileId, id) ||
        (Array.isArray(r.fileIds) && r.fileIds.some((x) => sameRecId(x, id)))
      ));
      if (!rec) continue;
      if (stno && rec.stno && String(rec.stno) !== String(stno)) continue;
      if (assignment && rec.assignmentId && rec.assignmentId !== assignment.id) continue;
      return rec;
    }
    return null;
  }

  function recsBySelectedIds(assignment, stno, ids) {
    const out = [];
    const seen = new Set();
    (ids || []).forEach((id) => {
      const rec = findOriginalRecById(assignment, stno, id) || {
        id,
        assignmentId: assignment && assignment.id,
        stno,
        source: "teacher-scan"
      };
      if (!rec || seen.has(String(rec.id))) return;
      seen.add(String(rec.id));
      out.push(rec);
    });
    return out;
  }

  async function deleteTeacherOriginals(assignment, stno, fileIds) {
    if (getRole() !== "teacher" || !assignment) return;
    const ids = (fileIds || []).map(String).filter(Boolean);
    if (!ids.length) {
      status(t("請先勾選要刪除的原件。", "Tick the original files to delete first."), true);
      return;
    }
    const recs = recsBySelectedIds(assignment, stno, ids).filter(isTeacherDeletableOriginal);
    if (!recs.length) {
      status(t("沒有可刪的原件。老師批改檔請用該檔的刪除按鈕。", "No originals to delete. Use each teacher-marked file’s delete button."), true);
      return;
    }
    const n = recs.length;
    const ok = await appConfirm(
      t(
        "確定刪除已選的 " + n + " 份原件？這會從該生的繳交紀錄移除，不能還原。學生上載與老師掃描都會刪除。",
        "Delete the " + n + " selected original(s)? They will be removed from this student’s submissions and cannot be undone. Student uploads and teacher scans are deleted."
      ),
      { ok: t("確定刪除", "Delete"), cancel: t("取消", "Cancel") }
    );
    if (!ok) return;
    scoresOpenStno = stno || scoresOpenStno;
    const recIds = recs.map((r) => r.id);
    const doneMsg = t("已成功刪除 " + n + " 份原件。", "Successfully deleted " + n + " original(s).");
    holdRemotePullUntil = Date.now() + 120000;
    status(t("正在刪除原件…", "Deleting originals…"));
    appBusy(t("正在刪除原件，請稍候。完成後才會顯示成功。", "Deleting originals. Please wait. Success will appear only after it is saved."));
    let filed = false;
    try {
      const remote = await pushRemote("deleteTeacherOriginals", {
        assignmentId: assignment.id,
        stno: stno,
        ids: recIds,
        scanScores: recs.filter((r) => r && (r.source === "teacher-scan" || r.source === "sim-scan")).map((r) => ({
          stno: String(r.stno || stno || ""),
          day: String(r.at || "").slice(0, 10)
        }))
      });
      const accepted = !!(remote && (
        remote.dropped ||
        remote.error === "missing" ||
        (remote.ok && remote.error !== "timeout" && remote.error !== "save" && remote.error !== "network")
      ));
      if (!accepted) {
        try { state = await pullRemote(state); } catch {}
        const left = recIds.filter((id) => findOriginalRecById(assignment, stno, id));
        if (left.length) {
          holdRemotePullUntil = 0;
          const failMsg = teacherDeleteFailText(remote);
          status(failMsg, true);
          appPopup(failMsg, true);
          return;
        }
      }
      if (remote && remote.state) state = mergeState(state, remote);
      dropLocalStudentFiles(recIds.concat(remote && Array.isArray(remote.deleted) ? remote.deleted : []));
      dropLocalScanScores(assignment.id, recs);
      filed = true;
      try { saveState(state); } catch {}
      renderApp();
      holdRemotePullUntil = 0;
      status("");
      appPopup(doneMsg);
    } catch {
      if (filed) {
        holdRemotePullUntil = 0;
        try { renderApp(); } catch {}
        status("");
        appPopup(doneMsg);
        return;
      }
      holdRemotePullUntil = 0;
      const failMsg = t("未能刪除。請檢查網絡後再試。", "Could not delete. Check the network and try again.");
      status(failMsg, true);
      appPopup(failMsg, true);
    }
  }

  function dropLocalScanScores(assignmentId, recs) {
    const stnos = new Set();
    const days = new Set();
    (recs || []).forEach((rec) => {
      if (!rec || (rec.source !== "teacher-scan" && rec.source !== "sim-scan")) return;
      stnos.add(String(rec.stno || ""));
      const day = String(rec.at || "").slice(0, 10);
      if (day) days.add(day);
    });
    if (!stnos.size) return;
    state.writtenScores = (state.writtenScores || []).filter((s) => {
      if (!s || String(s.assignmentId || "") !== String(assignmentId || "")) return true;
      if (s.source !== "scan") return true;
      if (!stnos.has(String(s.stno || ""))) return true;
      const day = String(s.at || "").slice(0, 10);
      if (day && days.size && !days.has(day)) return true;
      return false;
    });
  }

  function teacherDeleteFailText(remote) {
    const err = remote && remote.error;
    if (err === "forbidden") return t("只能刪自己作業的原件。", "You can only delete originals on assignments you created.");
    if (err === "auth") return t("登入已過期，請重新登入。", "Session expired. Please sign in again.");
    if (err === "timeout" || err === "save") {
      return t("雲端還在寫入，原件尚未確認刪除。請稍候再重整，不要當已刪掉。", "The cloud is still writing, so the delete is not confirmed. Wait, then refresh. Do not assume it is gone.");
    }
    if (err === "local" || err === "network") {
      return t("未能連上雲端，原件未刪除。", "Could not reach the cloud. The originals were not deleted.");
    }
    return t("未能刪除。請檢查網絡後再試。", "Could not delete. Check the network and try again.");
  }

  function dropLocalStudentAssignmentWork(assignment, stno, extraIds) {
    const aid = String((assignment && assignment.id) || "");
    const want = String(stno || "");
    const norm = normalizeStno(want) || want;
    const mine = (s) => {
      if (!s) return false;
      if (String(s.assignmentId || "") !== aid) return false;
      const row = String(s.stno || "");
      return row === want || row === norm;
    };
    const ids = [];
    (state.files || []).forEach((f) => {
      if (!mine(f) || f.source === "official-answer") return;
      if (f.id) ids.push(f.id);
      if (f.fileId) ids.push(f.fileId);
    });
    (extraIds || []).forEach((id) => { if (id) ids.push(id); });
    dropLocalStudentFiles(ids);
    state.mcSubmissions = (state.mcSubmissions || []).filter((s) => !mine(s));
    state.pdfSubmissions = (state.pdfSubmissions || []).filter((s) => !mine(s));
    state.writtenScores = (state.writtenScores || []).filter((s) => !mine(s));
    state.files = (state.files || []).filter((f) => !mine(f) || f.source === "official-answer");
    const asg = (state.assignments || []).find((a) => a && String(a.id) === aid) || assignment;
    if (asg) {
      if (asg.countedTries && typeof asg.countedTries === "object" && !Array.isArray(asg.countedTries)) {
        const next = Object.assign({}, asg.countedTries);
        delete next[want];
        delete next[norm];
        asg.countedTries = next;
      }
      if (asg.photoReselects && typeof asg.photoReselects === "object" && !Array.isArray(asg.photoReselects)) {
        const next = Object.assign({}, asg.photoReselects);
        delete next[want];
        delete next[norm];
        asg.photoReselects = next;
      }
      asg.returnedStnos = asgReturnedStnos(asg).filter((s) => String(s) !== want && String(s) !== norm);
    }
  }

  async function deleteStudentAssignmentWork(assignment, stno) {
    if (getRole() !== "teacher" || !assignment || !stno) return;
    if (rejectForeignAssignment(assignment)) return;
    const who = lookupName(stno);
    const label = stno + (who ? " · " + who : "");
    const ok = await appConfirm(
      t(
        "確定刪除 " + label + " 在這份作業的全部紀錄？選擇題、長題分數、上載／掃描原件和批改檔都會刪除，不能還原。學生帳戶不會刪。",
        "Delete all of " + label + "’s work on this assignment? Multiple-choice, written marks, uploads / scans and marked files will be removed and cannot be undone. The student account is kept."
      ),
      { ok: t("確定刪除", "Delete"), cancel: t("取消", "Cancel") }
    );
    if (!ok) return;
    scoresOpenStno = "";
    const doneMsg = t("已從這份作業刪除該生紀錄。", "That student’s work was deleted from this assignment.");
    if (isLocalUiPreview()) {
      dropLocalStudentAssignmentWork(assignment, stno);
      try { saveState(state); } catch {}
      renderApp();
      status("");
      appPopup(doneMsg);
      return;
    }
    holdRemotePullUntil = Date.now() + 120000;
    status(t("正在刪除該生這份功課…", "Deleting this student’s work…"));
    appBusy(t("正在從雲端刪除，請稍候。完成後才會顯示成功。", "Deleting from the cloud. Please wait. Success will appear only after it is saved."));
    let filed = false;
    try {
      const remote = await pushRemote("deleteStudentAssignmentWork", {
        assignmentId: assignment.id,
        stno: stno
      });
      const accepted = !!(remote && remote.ok && remote.error !== "timeout" && remote.error !== "save" && remote.error !== "network" && remote.mode !== "local");
      if (!accepted) {
        holdRemotePullUntil = 0;
        const failMsg = teacherDeleteFailText(remote);
        status(failMsg, true);
        appPopup(failMsg, true);
        return;
      }
      if (remote && remote.state) state = mergeState(state, remote);
      dropLocalStudentAssignmentWork(assignment, stno, remote && Array.isArray(remote.deleted) ? remote.deleted : []);
      filed = true;
      try { saveState(state); } catch {}
      renderApp();
      holdRemotePullUntil = 0;
      status("");
      appPopup(doneMsg);
    } catch {
      if (filed) {
        holdRemotePullUntil = 0;
        try { renderApp(); } catch {}
        status("");
        appPopup(doneMsg);
        return;
      }
      holdRemotePullUntil = 0;
      const failMsg = t("未能刪除。請檢查網絡後再試。", "Could not delete. Check the network and try again.");
      status(failMsg, true);
      appPopup(failMsg, true);
    }
  }

  function originalForFile(originals, file) {
    if (!originals || !file) return null;
    const hit = originals.find((o) => o && o.file === file);
    return hit ? hit.rec : null;
  }

  function studentOriginalStatus(messages, originals) {
    const list = originals || [];
    const cloud = list.some((o) => o && o.rec && cloudFileHref(fileHref(o.rec)));
    const failed = list.some((o) => o && o.rec && (o.rec.fileError === "too-large" || o.rec.fileError === "upload" || o.rec.fileError === "empty" || o.rec.fileError === "too-many-files"));
    const localOnly = list.some((o) => o && o.rec && o.rec.fileError === "local");
    const prefix = messages && messages.length ? messages.join(" ") + " " : "";
    if (failed && !cloud) {
      return prefix + t("原件未能交給老師。每檔最多 100MB，請縮小後再上載。", "The original could not reach the teacher. Each file can be up to 100MB; please shrink it and upload again.");
    }
    if (localOnly && !cloud) {
      return prefix + t("原件只留在這部電腦，老師看不到。請確認已連線後再上載。", "The original stayed on this device; the teacher cannot see it. Connect and upload again.");
    }
    if (!cloud && list.length) {
      return prefix + studentOriginalMissingText();
    }
    return prefix + t("原件已交給老師，但未能讀到答題紙。請確認四角黑格入鏡。", "Original saved for the teacher, but the sheet could not be read. Keep all four black squares in view.");
  }

  function studentOriginalMissingText() {
    return t(
      "答案已入帳，但相片／原件未成功交到雲端，老師現在打不開。請立刻再上載一次同一張 PNG／相片／PDF（每檔最多 100MB）。",
      "Answers were filed, but the photo / original did not reach the cloud, so the teacher cannot open it. Upload the same PNG / photo / PDF again now (up to 100MB each)."
    );
  }

  function attachStoredOriginal(sub, row, originals) {
    if (!sub || !row) return;
    const stored = (row.storedFileId
      ? { id: row.storedFileId, fileUrl: row.fileUrl, url: row.fileUrl }
      : originalForFile(originals, row.fileBlob)) || null;
    const href = stored ? cloudFileHref(fileHref(stored)) : "";
    if (stored && href) {
      sub.fileUrl = href;
      sub.fileId = stored.id;
      if (stored.batchId && !sub.batchId) sub.batchId = stored.batchId;
    }
  }

  function sameRecId(a, b) {
    return String(a || "") !== "" && String(a) === String(b || "");
  }

  function lookupFileHref(rec) {
    if (!rec) return "";
    const direct = cloudFileHref(fileHref(rec));
    if (direct) return direct;
    const pools = [state.files || [], state.mcSubmissions || [], state.pdfSubmissions || []];
    for (let p = 0; p < pools.length; p++) {
      const same = pools[p].find((f) => f && cloudFileHref(fileHref(f)) && (
        sameRecId(f.id, rec.id) || (rec.fileId && sameRecId(f.id, rec.fileId))
      ));
      if (same) return cloudFileHref(fileHref(same));
    }
    return "";
  }

  function allFilePools() {
    return [state.files || [], state.mcSubmissions || [], state.pdfSubmissions || []];
  }

  function findOpenRecord(id, hint) {
    const want = String(id || (hint && hint.id) || "");
    const name = normUploadName((hint && hint.fileName) || want);
    const stem = want.replace(/\.[a-z0-9]+$/i, "");
    const asg = hint && hint.assignmentId;
    const stno = hint && hint.stno;
    const scored = [];
    allFilePools().forEach((pool) => {
      pool.forEach((f) => {
        if (!f || !f.id) return;
        if (asg && f.assignmentId && f.assignmentId !== asg) return;
        if (stno && f.stno && String(f.stno) !== String(stno)) return;
        let score = 0;
        if (sameRecId(f.id, want) || sameRecId(f.fileId, want) || (hint && hint.fileId && sameRecId(f.id, hint.fileId))) score += 100;
        if (Array.isArray(f.fileIds) && f.fileIds.some((x) => sameRecId(x, want))) score += 100;
        const fname = normUploadName(f.fileName);
        if (name && fname === name) score += 50;
        if (stem && fname === stem) score += 40;
        if (!score) return;
        if (cloudFileHref(fileHref(f)) || lookupFileHref(f)) score += 20;
        if (!Array.isArray(f.answers)) score += 5;
        scored.push({ f, score });
      });
    });
    scored.sort((a, b) => b.score - a.score);
    return (scored[0] && scored[0].f) || hint || null;
  }

  function assignmentFileRecords(assignmentId, stno) {
    const out = [];
    const seen = new Set();
    const seenHref = new Set();
    const add = (r, kindHint) => {
      if (!r || !r.id || seen.has(String(r.id))) return;
      if (assignmentId && r.assignmentId !== assignmentId) return;
      if (stno && String(r.stno) !== String(stno)) return;
      const href = lookupFileHref(r) || cloudFileHref(fileHref(r));
      const hrefKey = href ? [r.stno || "", href].join("|") : "";
      if (hrefKey && seenHref.has(hrefKey)) return;
      seen.add(String(r.id));
      if (hrefKey) seenHref.add(hrefKey);
      out.push({
        ...r,
        fileUrl: href || fileHref(r),
        url: href || fileHref(r),
        kind: fileKindOf(r) || kindHint || ""
      });
    };
    (state.files || []).forEach((r) => add(r));
    (state.pdfSubmissions || []).forEach((s) => {
      if (!s || s.source === "web") return;
      if (lookupFileHref(s) || cloudFileHref(s.fileUrl || s.url) || getRole() === "teacher") add(s, "written");
    });
    (state.mcSubmissions || []).forEach((s) => {
      if (s && s.source !== "web" && (lookupFileHref(s) || cloudFileHref(s.fileUrl || s.url))) add(s, "mc");
    });
    return out.sort((a, b) => Number(!fileHref(b)) - Number(!fileHref(a)) || String(a.stno).localeCompare(String(b.stno)) || String(a.at || "").localeCompare(String(b.at || "")));
  }

  async function openCloudFile(id, hint) {
    if (!id) return null;
    const q = new URLSearchParams();
    q.set("id", String(id));
    if (hint && hint.assignmentId) q.set("assignmentId", String(hint.assignmentId));
    if (hint && hint.stno) q.set("stno", String(hint.stno));
    if (hint && hint.fileName) q.set("name", String(hint.fileName));
    if (hint && hint.fileId) q.set("fileId", String(hint.fileId));
    const headers = {};
    const sess = getSession();
    if (sess && sess.token) headers["x-mc-session"] = sess.token;
    const res = await fetch((typeof location !== "undefined" ? location.origin : "") + "/api/mc-file?" + q.toString(), {
      headers
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob && blob.size ? blob : null;
  }

  function collectOpenCandidates(rec) {
    const out = [];
    const seen = new Set();
    const add = (r) => {
      if (!r || !r.id || seen.has(String(r.id))) return;
      seen.add(String(r.id));
      out.push(r);
    };
    add(rec);
    add(findOpenRecord(rec && rec.id, rec));
    if (rec && rec.fileId) add(findOpenRecord(rec.fileId, rec));
    if (Array.isArray(rec && rec.fileIds)) {
      rec.fileIds.forEach((id) => add(findOpenRecord(id, rec)));
    }
    if (rec && rec.fileId) {
      add({
        id: rec.fileId,
        assignmentId: rec.assignmentId || "",
        stno: rec.stno || "",
        fileName: rec.fileName || "",
        fileUrl: fileHref(rec),
        url: fileHref(rec),
        mime: rec.mime || "",
        source: rec.source || "",
        kind: rec.kind || "",
        batchId: rec.batchId || "",
        at: rec.at || ""
      });
    }
    const fromUrl = fileIdFromHref(fileHref(rec));
    if (fromUrl) add(findOpenRecord(fromUrl));
    const name = normUploadName(rec && rec.fileName);
    allFilePools().forEach((pool) => {
      pool.forEach((f) => {
        if (!f) return;
        if (rec && rec.assignmentId && f.assignmentId !== rec.assignmentId) return;
        if (rec && rec.stno && String(f.stno) !== String(rec.stno)) return;
        const href = cloudFileHref(fileHref(f)) || lookupFileHref(f);
        const fname = normUploadName(f.fileName);
        if (name && fname === name) add(f);
        else if (href && sameRecId(f.id, rec && rec.id)) add(f);
      });
    });
    return out.sort((a, b) => Number(!cloudFileHref(fileHref(b))) - Number(!cloudFileHref(fileHref(a))) || Number(Array.isArray(a.answers)) - Number(Array.isArray(b.answers)));
  }

  async function storedFileBlob(rec, opts) {
    if (!rec) return null;
    const localHref = fileHref(rec);
    if (/^(blob:|data:)/i.test(localHref)) {
      try {
        const res = await fetch(localHref);
        const blob = await res.blob();
        if (blob && blob.size) return blob;
      } catch {}
    }
    const ids = [];
    const addId = (v) => {
      const s = String(v || "");
      if (s && ids.indexOf(s) < 0) ids.push(s);
    };
    addId(rec.fileId);
    addId(rec.id);
    addId(fileIdFromHref(fileHref(rec)));
    if (Array.isArray(rec.fileIds)) rec.fileIds.forEach(addId);
    collectOpenCandidates(rec).forEach((f) => {
      addId(f && f.id);
      addId(f && f.fileId);
    });
    const tryIds = async () => {
      for (let i = 0; i < ids.length; i++) {
        try {
          const blob = await openCloudFile(ids[i], rec);
          if (blob) return blob;
        } catch {}
      }
      return null;
    };
    let blob = await tryIds();
    if (!blob && !(opts && opts.skipPull)) {
      try {
        state = await pullRemote(state);
        saveState(state);
      } catch {}
      blob = await tryIds();
    }
    if (blob) return blob;
    try { blob = await idbGet("file:" + rec.id); } catch {}
    if (!blob) {
      try { blob = await idbGet("pdf:" + rec.id); } catch {}
    }
    return blob && blob.size ? blob : null;
  }

  function fileOpenFailText(rec) {
    if (isImageOriginal(rec)) {
      return t(
        "這張相片的交卷紀錄仍在，但雲端原件已讀不到（可能被清掉或從未成功上載）。請學生再上載一次相片（JPG／PNG）。",
        "This submission is still recorded, but the photo itself is gone from the cloud. Ask the student to upload the photo (JPG / PNG) again."
      );
    }
    if (isPdfOriginal(rec)) {
      return t(
        "這份 PDF 在雲端讀不到。答案可能已同步，但檔案本體未送到雲端（掃描 PDF 往往偏大）。請學生再上載一次。",
        "This PDF is not available in the cloud. The answers may have synced while the file did not (scan PDFs are often large). Ask the student to upload it again."
      );
    }
    return t(
      "這份檔在雲端讀不到。答案可能已同步，但原件未成功上載。請學生再上載一次 PNG／相片／PDF。",
      "This file is not available in the cloud. The answers may have synced while the original did not. Ask the student to upload the PNG / photo / PDF again."
    );
  }

  async function openStoredFile(rec) {
    if (!rec || !(rec.id || rec.fileName)) return;
    try {
      state = await pullRemote(state);
      saveState(state);
    } catch {}
    const resolved = findOpenRecord(rec.id, rec) || rec;
    const candidates = collectOpenCandidates(resolved);
    for (let i = 0; i < candidates.length; i++) {
      const blob = await storedFileBlob(candidates[i], { skipPull: true });
      if (blob) {
        window.open(URL.createObjectURL(blob), "_blank", "noopener");
        return;
      }
      const href = lookupFileHref(candidates[i]) || cloudFileHref(fileHref(candidates[i]));
      if (href && /public\.blob\.vercel-storage\.com/i.test(href)) {
        window.open(href, "_blank", "noopener");
        return;
      }
    }
    status(fileOpenFailText(rec), true);
  }

  function fileListHtml(recs, opts) {
    const showStno = !(opts && opts.hideStno);
    const selectable = !!(opts && opts.selectable);
    const skipIds = (opts && opts.skipIds) || null;
    if (!recs || !recs.length) {
      return '<p class="hint">' + t("尚未有上載檔案。", "No uploaded files yet.") + "</p>";
    }
    return '<ul class="file-list">' + recs.map((r) => {
      const klab = fileKindLabel(fileKindOf(r) || r.kind);
      const rid = String(r.id || "");
      const checked = !(skipIds && skipIds.has(rid));
      const chk = selectable
        ? '<label class="chk file-pick"><input type="checkbox" data-merge-file="' + escapeHtml(rid) + '"' +
          (checked ? " checked" : "") + "></label>"
        : "";
      return "<li>" + chk + "<strong>" + (showStno ? escapeHtml(r.stno || "") + " " : "") + "</strong>" +
      escapeHtml(r.fileName || t("檔案", "File")) +
      (klab ? " · " + escapeHtml(klab) : "") +
      (parseHwCode(r.hwCode) ? " · " + escapeHtml(hwDisplay(r.hwCode)) : "") +
      " · " + escapeHtml(sourceLabel(r.source)) +
      (r.late ? lateTagHtml() : "") +
      (r.at ? " · " + escapeHtml(formatAt(r.at)) : "") +
      ' <button type="button" class="btn" data-openfile="' + escapeHtml(String(r.id)) + '"' +
      (r.fileId ? ' data-fileid="' + escapeHtml(String(r.fileId)) + '"' : "") +
      (r.assignmentId ? ' data-assignment="' + escapeHtml(String(r.assignmentId)) + '"' : "") +
      (r.stno ? ' data-stno="' + escapeHtml(String(r.stno)) + '"' : "") +
      (r.fileName ? ' data-filename="' + escapeHtml(r.fileName) + '"' : "") +
      '>' + t("開啟", "Open") + "</button>" +
      (opts && (typeof opts.canDelete === "function" ? opts.canDelete(r) : opts.canDelete) ? ' <button type="button" class="btn btn-del" data-delfile="' + escapeHtml(r.id) + '">' + t("刪除此檔", "Delete this file") + "</button>" : "") +
      "</li>";
    }).join("") + "</ul>";
  }

  function bindFileList(host, recs, opts) {
    if (!host) return;
    host.querySelectorAll("[data-openfile]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const listedId = btn.getAttribute("data-openfile");
        const listed = (recs || []).find((r) => sameRecId(r.id, listedId));
        const fileId = btn.getAttribute("data-fileid") || (listed && listed.fileId) || "";
        const id = fileId || listedId;
        const hint = {
          id,
          fileId,
          assignmentId: btn.getAttribute("data-assignment") || (listed && listed.assignmentId) || "",
          stno: btn.getAttribute("data-stno") || (listed && listed.stno) || "",
          fileName: btn.getAttribute("data-filename") || (listed && listed.fileName) || listedId
        };
        openStoredFile(findOpenRecord(id, listed || hint) || listed || hint);
      };
    });
    if (opts && typeof opts.onDelete === "function") {
      host.querySelectorAll("[data-delfile]").forEach((btn) => {
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          opts.onDelete(btn.getAttribute("data-delfile"));
        };
      });
    }
  }

  const MARK_COLORS = [
    { id: "red", hex: "#dc2626" },
    { id: "blue", hex: "#2563eb" },
    { id: "green", hex: "#16a34a" },
    { id: "orange", hex: "#ea580c" },
    { id: "purple", hex: "#7c3aed" },
    { id: "black", hex: "#111827" }
  ];
  const MARK_WIDTHS = { thin: 0.0028, mid: 0.0046, thick: 0.0082 };
  const MARK_ERASE_WIDTHS = { thin: 0.006, mid: 0.012, thick: 0.024 };

  let markStudio = null;
  let markFingerPan = null;
  let scoresOpenStno = "";
  let scoresOpenAsgId = "";
  let scoresFocusStno = "";
  let focusCompareIds = null;
  let focusCompareSeen = "";
  let combineOpen = false;
  let combineShowGrid = false;
  let combineSelectedIds = null;
  let overviewOpen = false;
  let overviewSelectedIds = null;
  let overviewClasses = null;
  let overviewQuery = "";
  let overviewScopeSeen = "";
  let refillScores = null;
  let scoresSortMode = "stno";
  let scoresVisible = true;
  let scoresSubmittedOnly = false;
  let scoresMissingOnly = false;
  const FACILITY_BAND_KEY = "htms-mc-fac-bands";

  function facilityColor(raw, fallback) {
    const s = String(raw || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
  }

  function facilityCut(raw, fallback, min, max) {
    if (raw == null || raw === "") return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeFacilityBands(raw) {
    const greenAt = facilityCut(raw && raw.greenAt, 80, 1, 100);
    let orangeAt = facilityCut(raw && raw.orangeAt, 60, 0, 99);
    if (orangeAt >= greenAt) orangeAt = Math.max(0, greenAt - 1);
    return {
      greenAt,
      orangeAt,
      green: facilityColor(raw && raw.green, "#16a34a"),
      orange: facilityColor(raw && raw.orange, "#f59e0b"),
      red: facilityColor(raw && raw.red, "#dc2626")
    };
  }

  function loadFacilityBands() {
    try {
      return normalizeFacilityBands(JSON.parse(localStorage.getItem(FACILITY_BAND_KEY) || "null"));
    } catch {
      return normalizeFacilityBands(null);
    }
  }

  let facilityBands = loadFacilityBands();

  function saveFacilityBands(next) {
    facilityBands = normalizeFacilityBands(next);
    try { localStorage.setItem(FACILITY_BAND_KEY, JSON.stringify(facilityBands)); } catch {}
    return facilityBands;
  }

  function facilityBandOf(pct) {
    const n = Number(pct);
    if (n >= facilityBands.greenAt) return { cls: "high", color: facilityBands.green };
    if (n >= facilityBands.orangeAt) return { cls: "mid", color: facilityBands.orange };
    return { cls: "low", color: facilityBands.red };
  }

  function facilityTuneHtml() {
    const b = facilityBands;
    return '<div class="fac-tune">' +
      "<span>" + t("答對率顏色", "Facility colours") + "</span>" +
      '<label>' + t("綠色 ≥", "Green ≥") +
        '<input id="fac-green-at" type="number" min="1" max="100" step="1" value="' + b.greenAt + '">%</label>' +
      '<input id="fac-green-color" type="color" value="' + b.green + '" aria-label="' + t("綠色", "Green") + '">' +
      '<label>' + t("橙色 ≥", "Orange ≥") +
        '<input id="fac-orange-at" type="number" min="0" max="99" step="1" value="' + b.orangeAt + '">%</label>' +
      '<input id="fac-orange-color" type="color" value="' + b.orange + '" aria-label="' + t("橙色", "Orange") + '">' +
      "<span>" + t("紅色 < ", "Red < ") + '<b id="fac-red-at">' + b.orangeAt + "</b>%</span>" +
      '<input id="fac-red-color" type="color" value="' + b.red + '" aria-label="' + t("紅色", "Red") + '">' +
    "</div>";
  }

  function paintFacilityBars(root) {
    const box = root || document;
    box.querySelectorAll(".bar i[data-pct]").forEach((el) => {
      const band = facilityBandOf(el.getAttribute("data-pct"));
      el.className = band.cls;
      el.style.background = band.color;
    });
    const redAt = $("fac-red-at");
    if (redAt) redAt.textContent = String(facilityBands.orangeAt);
  }

  function bindFacilityBands(box) {
    function readNext() {
      const gEl = $("fac-green-at");
      const oEl = $("fac-orange-at");
      return {
        greenAt: gEl && gEl.value !== "" ? gEl.value : facilityBands.greenAt,
        orangeAt: oEl && oEl.value !== "" ? oEl.value : facilityBands.orangeAt,
        green: ($("fac-green-color") && $("fac-green-color").value) || facilityBands.green,
        orange: ($("fac-orange-color") && $("fac-orange-color").value) || facilityBands.orange,
        red: ($("fac-red-color") && $("fac-red-color").value) || facilityBands.red
      };
    }
    function apply(commit) {
      const next = readNext();
      const gNum = Math.round(Number(next.greenAt));
      const oNum = Math.round(Number(next.orangeAt));
      if (!Number.isFinite(gNum) || !Number.isFinite(oNum)) return;
      if (!commit && oNum >= gNum) return;
      saveFacilityBands(next);
      const gEl = $("fac-green-at");
      const oEl = $("fac-orange-at");
      if (commit) {
        if (gEl) gEl.value = String(facilityBands.greenAt);
        if (oEl) oEl.value = String(facilityBands.orangeAt);
      }
      paintFacilityBars(box);
    }
    ["fac-green-at", "fac-orange-at"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => apply(false));
      el.addEventListener("change", () => apply(true));
    });
    ["fac-green-color", "fac-orange-color", "fac-red-color"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => apply(true));
    });
  }

  function toScanCanvas(src) {
    const c = document.createElement("canvas");
    c.width = src.width || src.naturalWidth || 0;
    c.height = src.height || src.naturalHeight || 0;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0);
    if (!c.width || !c.height) return c;
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      let y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      y = (y - 128) * 1.42 + 118;
      if (y < 0) y = 0;
      if (y > 255) y = 255;
      const bw = y < 160 ? y * 0.82 : 205 + (y - 160) * 0.55;
      d[i] = d[i + 1] = d[i + 2] = bw > 255 ? 255 : bw;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function canvasesToPdfBlob(pages, opts) {
    if (!window.jspdf) throw new Error("jspdf");
    const JsPDF = window.jspdf.jsPDF;
    const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const maxW = 210;
    const maxH = 297;
    const asScan = !!(opts && opts.scan);
    const quality = asScan ? 0.76 : 0.9;
    let added = 0;
    pages.forEach((src) => {
      const page = asScan ? toScanCanvas(src) : src;
      if (!page.width || !page.height) return;
      const hmm = maxW * page.height / page.width;
      const useW = hmm > maxH ? maxH * page.width / page.height : maxW;
      const useH = hmm > maxH ? maxH : hmm;
      if (added) doc.addPage();
      doc.addImage(page.toDataURL("image/jpeg", quality), "JPEG", (maxW - useW) / 2, (maxH - useH) / 2, useW, useH);
      added += 1;
    });
    if (!added) throw new Error("empty");
    return doc.output("blob");
  }

  function canvasesToScanPdfBlob(pages) {
    return canvasesToPdfBlob(pages, { scan: true });
  }

  async function recsToScanPages(recs) {
    const pages = [];
    for (let i = 0; i < (recs || []).length; i++) {
      const blob = await storedFileBlob(recs[i]);
      if (!blob) continue;
      const file = new File([blob], recs[i].fileName || "sheet", { type: recs[i].mime || blob.type || "" });
      const canvases = await fileToCanvases(file);
      canvases.forEach((c) => pages.push(toScanCanvas(c)));
    }
    return pages;
  }

  function demoScanPages() {
    const pages = [];
    for (let i = 0; i < 3; i++) {
      const c = document.createElement("canvas");
      c.width = 1240;
      c.height = 1754;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#f2f2ee";
      ctx.fillRect(0, 0, c.width, c.height);
      const img = ctx.getImageData(0, 0, c.width, c.height);
      for (let p = 0; p < img.data.length; p += 16) {
        const n = 214 + ((p / 16) % 17);
        img.data[p] = img.data[p + 1] = img.data[p + 2] = n;
        img.data[p + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      ctx.fillStyle = "#1a1a1a";
      ctx.font = "bold 42px serif";
      ctx.fillText(t("示範掃描頁 ", "Demo scan page ") + (i + 1), 72, 110);
      ctx.font = "22px serif";
      ctx.fillText(t("放大縮小後筆跡應仍貼著格子。", "Strokes should stay on the lines after zoom."), 72, 156);
      ctx.strokeStyle = "#2a2a2a";
      ctx.lineWidth = 2;
      for (let y = 220; y < 1680; y += 52) {
        ctx.beginPath();
        ctx.moveTo(72, y);
        ctx.lineTo(1168, y);
        ctx.stroke();
      }
      pages.push(toScanCanvas(c));
    }
    return pages;
  }

  function markPagePos(ev, canvas) {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) / Math.max(1, r.width);
    const y = (ev.clientY - r.top) / Math.max(1, r.height);
    return {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y))
    };
  }

  function clamp01(n) {
    return Math.min(1, Math.max(0, n));
  }

  function normCropBox(x0, y0, x1, y1) {
    const l = clamp01(Math.min(x0, x1));
    const t = clamp01(Math.min(y0, y1));
    const r = clamp01(Math.max(x0, x1));
    const b = clamp01(Math.max(y0, y1));
    return { x: l, y: t, w: r - l, h: b - t };
  }

  function cropRectValid(r) {
    return !!(r && r.w >= 0.05 && r.h >= 0.05);
  }

  function pageHasAppliedCrop(i) {
    const c = markStudio && markStudio.crops && markStudio.crops[i];
    return !!(c && (c.w < 0.999 || c.h < 0.999 || c.x > 0.001 || c.y > 0.001));
  }

  function composeNormCrop(prev, next) {
    if (!next) return prev || null;
    if (!prev) return { x: next.x, y: next.y, w: next.w, h: next.h };
    return {
      x: prev.x + next.x * prev.w,
      y: prev.y + next.y * prev.h,
      w: prev.w * next.w,
      h: prev.h * next.h
    };
  }

  function whiteCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(8, w || 1240);
    c.height = Math.max(8, h || 1754);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function fitCanvasInto(src, tw, th) {
    const c = whiteCanvas(tw, th);
    if (!src || !src.width || !src.height) return c;
    const scale = Math.min(tw / src.width, th / src.height);
    const dw = Math.max(1, Math.round(src.width * scale));
    const dh = Math.max(1, Math.round(src.height * scale));
    c.getContext("2d").drawImage(src, Math.round((tw - dw) / 2), Math.round((th - dh) / 2), dw, dh);
    return c;
  }

  function paperContentBox(canvas) {
    const w = canvas.width || 1;
    const h = canvas.height || 1;
    const d = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    const step = 2;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        if (lumaOf(d[i], d[i + 1], d[i + 2]) < 244 || sat > 14) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { x: 0, y: 0, w: w, h: h };
    const pad = Math.round(Math.min(w, h) * 0.012);
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function fitCanvasIntoBox(src, tw, th, box) {
    if (!box) return fitCanvasInto(src, tw, th);
    const c = whiteCanvas(tw, th);
    if (!src || !src.width || !src.height) return c;
    const scale = Math.min(box.w / src.width, box.h / src.height);
    const dw = Math.max(1, Math.round(src.width * scale));
    const dh = Math.max(1, Math.round(src.height * scale));
    c.getContext("2d").drawImage(
      src,
      Math.round(box.x + (box.w - dw) / 2),
      Math.round(box.y + (box.h - dh) / 2),
      dw,
      dh
    );
    return c;
  }

  function lumaOf(r, g, b) {
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function isTeacherColorPixel(r, g, b) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max - min;
    if (sat < 16) return false;
    if (r - g > 16 && r - b > 16 && r > 70) return true;
    if (b - r > 14 && b - g > 10 && b > 60) return true;
    if (g - r > 14 && g - b > 10 && g > 60) return true;
    if (r > 90 && g > 48 && r > g && g - b > 10 && sat > 20) return true;
    if (r > 60 && b > 60 && Math.min(r, b) - g > 10 && sat > 18) return true;
    if (sat < 42 && Math.abs(r - g) < 14 && Math.abs(g - b) < 14 && Math.abs(r - b) < 14) return false;
    return sat >= 24 && max >= 55;
  }

  function markPagesAligned(orig, baked) {
    if (!orig || !baked || !orig.width || !baked.width) return false;
    const w = 180;
    const h = Math.max(1, Math.round((baked.height || 1) * w / Math.max(1, baked.width)));
    const a = document.createElement("canvas");
    const b = document.createElement("canvas");
    a.width = b.width = w;
    a.height = b.height = h;
    a.getContext("2d").drawImage(orig, 0, 0, w, h);
    b.getContext("2d").drawImage(baked, 0, 0, w, h);
    const ad = a.getContext("2d").getImageData(0, 0, w, h).data;
    const bd = b.getContext("2d").getImageData(0, 0, w, h).data;
    let diff = 0;
    let n = 0;
    for (let i = 0; i < ad.length; i += 16) {
      const sat = Math.max(bd[i], bd[i + 1], bd[i + 2]) - Math.min(bd[i], bd[i + 1], bd[i + 2]);
      if (sat > 40) continue;
      diff += Math.abs(lumaOf(ad[i], ad[i + 1], ad[i + 2]) - lumaOf(bd[i], bd[i + 1], bd[i + 2]));
      n += 1;
    }
    return n > 40 && (diff / n) < 30;
  }

  function dilateMask(mask, w, h, radius) {
    const r = Math.max(1, radius | 0);
    const tmp = new Uint8Array(w * h);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let on = 0;
        const x0 = x - r < 0 ? 0 : x - r;
        const x1 = x + r > w - 1 ? w - 1 : x + r;
        for (let xx = x0; xx <= x1; xx++) {
          if (mask[row + xx]) {
            on = 1;
            break;
          }
        }
        tmp[row + x] = on;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let on = 0;
        const y0 = y - r < 0 ? 0 : y - r;
        const y1 = y + r > h - 1 ? h - 1 : y + r;
        for (let yy = y0; yy <= y1; yy++) {
          if (tmp[yy * w + x]) {
            on = 1;
            break;
          }
        }
        out[y * w + x] = on;
      }
    }
    return out;
  }

  function inpaintMaskedRgb(data, mask, w, h) {
    const src = new Uint8ClampedArray(data);
    const sample = (x, y) => {
      const i = (y * w + x) * 4;
      return [src[i], src[i + 1], src[i + 2]];
    };
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        const i0 = y * w + x;
        if (!mask[i0]) {
          x += 1;
          continue;
        }
        let x1 = x + 1;
        while (x1 < w && mask[y * w + x1]) x1 += 1;
        const left = x > 0 && !mask[y * w + x - 1] ? sample(x - 1, y) : null;
        const right = x1 < w && !mask[y * w + x1] ? sample(x1, y) : null;
        const a = left || right || [236, 236, 232];
        const b = right || left || a;
        const n = x1 - x;
        for (let k = 0; k < n; k++) {
          const t = (k + 1) / (n + 1);
          const i = (y * w + x + k) * 4;
          data[i] = a[0] + (b[0] - a[0]) * t;
          data[i + 1] = a[1] + (b[1] - a[1]) * t;
          data[i + 2] = a[2] + (b[2] - a[2]) * t;
          data[i + 3] = 255;
        }
        x = x1;
      }
    }
    for (let x = 0; x < w; x++) {
      let y = 0;
      while (y < h) {
        const i0 = y * w + x;
        if (!mask[i0]) {
          y += 1;
          continue;
        }
        let y1 = y + 1;
        while (y1 < h && mask[y1 * w + x]) y1 += 1;
        const up = y > 0 && !mask[(y - 1) * w + x] ? sample(x, y - 1) : null;
        const down = y1 < h && !mask[y1 * w + x] ? sample(x, y1) : null;
        const a = up || down || [236, 236, 232];
        const b = down || up || a;
        const n = y1 - y;
        for (let k = 0; k < n; k++) {
          const t = (k + 1) / (n + 1);
          const i = ((y + k) * w + x) * 4;
          data[i] = (data[i] + a[0] + (b[0] - a[0]) * t) * 0.5;
          data[i + 1] = (data[i + 1] + a[1] + (b[1] - a[1]) * t) * 0.5;
          data[i + 2] = (data[i + 2] + a[2] + (b[2] - a[2]) * t) * 0.5;
          data[i + 3] = 255;
        }
        y = y1;
      }
    }
  }

  function splitBakedInk(baked, origAligned) {
    const w = baked.width || 1;
    const h = baked.height || 1;
    const base = document.createElement("canvas");
    const marks = document.createElement("canvas");
    base.width = marks.width = w;
    base.height = marks.height = h;
    const bctx = base.getContext("2d", { willReadFrequently: true });
    const mctx = marks.getContext("2d");
    const sd = baked.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let od = null;
    if (origAligned) {
      bctx.drawImage(origAligned, 0, 0, w, h);
      od = bctx.getImageData(0, 0, w, h).data;
    } else {
      bctx.drawImage(baked, 0, 0, w, h);
    }
    const core = new Uint8Array(w * h);
    for (let p = 0, i = 0; p < core.length; p++, i += 4) {
      const r = sd[i];
      const g = sd[i + 1];
      const b = sd[i + 2];
      if (isTeacherColorPixel(r, g, b)) {
        core[p] = 1;
        continue;
      }
      if (!od) continue;
      const dr = r - od[i];
      const dg = g - od[i + 1];
      const dbv = b - od[i + 2];
      const dy = Math.abs(lumaOf(r, g, b) - lumaOf(od[i], od[i + 1], od[i + 2]));
      if ((dr * dr + dg * dg + dbv * dbv) > 2209 && dy > 28) core[p] = 1;
    }
    const mask = dilateMask(core, w, h, Math.max(2, Math.round(Math.min(w, h) * 0.0024)));
    const markImg = mctx.createImageData(w, h);
    const md = markImg.data;
    for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
      if (!mask[p]) continue;
      md[i] = sd[i];
      md[i + 1] = sd[i + 1];
      md[i + 2] = sd[i + 2];
      md[i + 3] = 255;
    }
    mctx.putImageData(markImg, 0, 0);
    if (!origAligned) {
      const bd = bctx.getImageData(0, 0, w, h);
      inpaintMaskedRgb(bd.data, mask, w, h);
      bctx.putImageData(bd, 0, 0);
    }
    return { base, marks };
  }

  function fitOriginalToBaked(src, baked) {
    if (!src || !src.width || !baked || !baked.width) return null;
    const boxed = fitCanvasIntoBox(src, baked.width, baked.height, paperContentBox(baked));
    if (markPagesAligned(boxed, baked)) return boxed;
    const full = fitCanvasInto(src, baked.width, baked.height);
    return markPagesAligned(full, baked) ? full : null;
  }

  function cropCanvasByNorm(src, box) {
    if (!src || !box) return src;
    const sw = src.width || 1;
    const sh = src.height || 1;
    let x = Math.round(box.x * sw);
    let y = Math.round(box.y * sh);
    let w = Math.round(box.w * sw);
    let h = Math.round(box.h * sh);
    x = Math.max(0, Math.min(sw - 1, x));
    y = Math.max(0, Math.min(sh - 1, y));
    w = Math.max(8, Math.min(sw - x, w));
    h = Math.max(8, Math.min(sh - y, h));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(src, x, y, w, h, 0, 0, w, h);
    return c;
  }

  function cropHandleAt(p) {
    const r = markStudio && markStudio.cropRect;
    if (!p || !cropRectValid(r)) return null;
    const hit = 0.028;
    const x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
    const n = Math.abs(p.y - y0) <= hit;
    const s = Math.abs(p.y - y1) <= hit;
    const w = Math.abs(p.x - x0) <= hit;
    const e = Math.abs(p.x - x1) <= hit;
    const inX = p.x >= x0 - hit && p.x <= x1 + hit;
    const inY = p.y >= y0 - hit && p.y <= y1 + hit;
    if (n && w) return "nw";
    if (n && e) return "ne";
    if (s && w) return "sw";
    if (s && e) return "se";
    if (n && inX) return "n";
    if (s && inX) return "s";
    if (w && inY) return "w";
    if (e && inY) return "e";
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) return "move";
    return null;
  }

  function applyCropHandle(startRect, handle, from, to) {
    if (handle === "new" || !startRect) return normCropBox(from.x, from.y, to.x, to.y);
    if (handle === "move") {
      const w = startRect.w, h = startRect.h;
      return {
        x: Math.min(Math.max(0, startRect.x + (to.x - from.x)), 1 - w),
        y: Math.min(Math.max(0, startRect.y + (to.y - from.y)), 1 - h),
        w,
        h
      };
    }
    let x0 = startRect.x, y0 = startRect.y;
    let x1 = startRect.x + startRect.w, y1 = startRect.y + startRect.h;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (handle === "n" || handle === "nw" || handle === "ne") y0 += dy;
    if (handle === "s" || handle === "sw" || handle === "se") y1 += dy;
    if (handle === "w" || handle === "nw" || handle === "sw") x0 += dx;
    if (handle === "e" || handle === "ne" || handle === "se") x1 += dx;
    return normCropBox(x0, y0, x1, y1);
  }

  function cropCursor(handle) {
    if (handle === "n" || handle === "s") return "ns-resize";
    if (handle === "e" || handle === "w") return "ew-resize";
    if (handle === "nw" || handle === "se") return "nwse-resize";
    if (handle === "ne" || handle === "sw") return "nesw-resize";
    if (handle === "move") return "move";
    return "crosshair";
  }

  function defaultMarkHint() {
    return isFineMouse()
      ? t(
        "滑鼠一按就畫。掃描方向不對用「左轉／右轉」。可用「裁邊」裁走桌面／多餘邊。「刪除此頁」只從今次批改拿掉一頁，學生原件不會刪。筆跡跟頁面座標，放大不會移位。",
        "Mouse draws immediately. Use Rotate left / right if the scan is sideways. Use Crop to trim desk or extra margins. Delete this page removes it from this marking only; student originals stay. Strokes stay on the page when you zoom."
      )
      : t(
        "預設移動頁面。按「開始批改」才畫；有觸控筆時只用筆畫，手指只負責移頁。掃描方向不對用「左轉／右轉」。可用「裁邊」或「刪除此頁」（只影響今次批改）。未保存關閉會先確認。",
        "Default is pan. Tap Start marking to draw. With a stylus, only the pen draws; fingers pan. Use Rotate left / right if the scan is sideways. Use Crop, or Delete this page (this marking only). Closing unsaved work asks first."
      );
  }

  function syncMarkHint() {
    if (!$("mark-hint") || !markStudio) return;
    if (markStudio.cropOn) {
      $("mark-hint").textContent = t(
        "拖出矩形或拉四邊手把，再按「套用裁邊」。套用後本頁筆跡會重設。可按「重設裁邊」還原整頁。",
        "Drag a box or the edge handles, then Apply crop. Applying clears strokes on this page. Reset crop restores the full page."
      );
      return;
    }
    if (markStudio.tool === "eraser") {
      $("mark-hint").textContent = markStudio.baked
        ? t(
          "擦膠會從上次批改圖層真正移除筆跡，不會擦學生原件。幼／中／粗可調擦膠大小。",
          "Eraser permanently removes previous mark ink from that layer. Student writing stays. Thin / Mid / Thick change eraser size."
        )
        : t(
          "擦膠只擦今次批改的筆跡，不會改學生原件。幼／中／粗可調擦膠大小。",
          "Eraser only removes session ink. Student originals stay. Thin / Mid / Thick change eraser size."
        );
      return;
    }
    if (markStudio.tool === "circle") {
      $("mark-hint").textContent = t(
        "拖出矩形畫橢圓；按住 Shift 畫正圓。",
        "Drag a box for an oval. Hold Shift for a circle."
      );
      return;
    }
    $("mark-hint").textContent = defaultMarkHint();
  }

  function renderMarkCrop() {
    const layer = $("mark-crop-layer");
    const rectEl = $("mark-crop-rect");
    if (!layer || !rectEl) return;
    const on = !!(markStudio && markStudio.cropOn);
    layer.hidden = !on;
    const r = markStudio && markStudio.cropRect;
    if (!on || !cropRectValid(r)) {
      rectEl.hidden = true;
      return;
    }
    rectEl.hidden = false;
    rectEl.style.left = (r.x * 100) + "%";
    rectEl.style.top = (r.y * 100) + "%";
    rectEl.style.width = (r.w * 100) + "%";
    rectEl.style.height = (r.h * 100) + "%";
  }

  function syncMarkCropUi() {
    if (!markStudio) return;
    if ($("mark-crop")) $("mark-crop").classList.toggle("on", !!markStudio.cropOn);
    if ($("mark-crop-apply")) {
      $("mark-crop-apply").hidden = !markStudio.cropOn;
      $("mark-crop-apply").disabled = !cropRectValid(markStudio.cropRect);
    }
    if ($("mark-crop-reset")) {
      $("mark-crop-reset").disabled = !pageHasAppliedCrop(markStudio.page) && !(markStudio.cropOn && markStudio.cropRect);
    }
    renderMarkCrop();
    syncMarkHint();
  }

  function setMarkCropOn(on) {
    if (!markStudio) return;
    markStudio.cropOn = !!on;
    markStudio.cropHandle = null;
    markStudio.cropStart = null;
    if (!on) markStudio.cropRect = null;
    else if (!cropRectValid(markStudio.cropRect)) markStudio.cropRect = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
    syncMarkCropUi();
    syncMarkDrawMode();
    syncMarkTools();
  }

  function rebuildMarkPageFromCrop(i) {
    if (!markStudio) return;
    const orig = markStudio.origPages[i] || markStudio.pages[i];
    const crop = markStudio.crops[i];
    markStudio.pages[i] = crop ? cropCanvasByNorm(orig, crop) : orig;
    if (markStudio.bakedOrig && markStudio.baked) {
      const bakedOrig = markStudio.bakedOrig[i];
      markStudio.baked[i] = crop && bakedOrig ? cropCanvasByNorm(bakedOrig, crop) : bakedOrig || null;
    }
  }

  function applyMarkCrop() {
    if (!markStudio || !cropRectValid(markStudio.cropRect)) return;
    const i = markStudio.page;
    const hasInk = ((markStudio.strokes[i] || []).length > 0);
    if (hasInk && !window.confirm(t(
      "套用裁邊會重設本頁筆跡。仍要裁邊？",
      "Applying crop will reset strokes on this page. Continue?"
    ))) return;
    if (!markStudio.cropHist[i]) markStudio.cropHist[i] = [];
    markStudio.cropHist[i].push({
      crop: markStudio.crops[i] ? Object.assign({}, markStudio.crops[i]) : null,
      strokes: (markStudio.strokes[i] || []).slice()
    });
    markStudio.crops[i] = composeNormCrop(markStudio.crops[i], markStudio.cropRect);
    rebuildMarkPageFromCrop(i);
    markStudio.strokes[i] = [];
    if (markStudio.ocr) markStudio.ocr[i] = emptyOcrPage();
    markStudio.redo = [];
    markStudio.dirty = true;
    markStudio.cropRect = null;
    markStudio.cropOn = false;
    markStudio.cropHandle = null;
    markStudio.cropStart = null;
    syncMarkCropUi();
    syncMarkDrawMode();
    syncMarkTools();
    renderMarkPage();
  }

  function resetMarkCrop() {
    if (!markStudio) return;
    const i = markStudio.page;
    const had = pageHasAppliedCrop(i) || !!markStudio.cropRect;
    if (!had) return;
    if (pageHasAppliedCrop(i)) {
      if (!markStudio.cropHist[i]) markStudio.cropHist[i] = [];
      markStudio.cropHist[i].push({
        crop: markStudio.crops[i] ? Object.assign({}, markStudio.crops[i]) : null,
        strokes: (markStudio.strokes[i] || []).slice()
      });
      markStudio.crops[i] = null;
      rebuildMarkPageFromCrop(i);
      markStudio.strokes[i] = [];
      if (markStudio.ocr) markStudio.ocr[i] = emptyOcrPage();
      markStudio.dirty = true;
    }
    markStudio.cropRect = markStudio.cropOn ? { x: 0.06, y: 0.06, w: 0.88, h: 0.88 } : null;
    markStudio.cropHandle = null;
    markStudio.cropStart = null;
    markStudio.redo = [];
    syncMarkCropUi();
    renderMarkPage();
  }

  function rotateNormPoint(p, turns) {
    if (!p) return p;
    let t = ((Number(turns) || 0) % 4 + 4) % 4;
    let x = Number(p.x);
    let y = Number(p.y);
    while (t--) {
      const nx = 1 - y;
      const ny = x;
      x = nx;
      y = ny;
    }
    return { x: clamp01(x), y: clamp01(y) };
  }

  function rotateNormRect(r, turns) {
    if (!r) return r;
    const t = ((Number(turns) || 0) % 4 + 4) % 4;
    if (!t) return { x: r.x, y: r.y, w: r.w, h: r.h };
    const corners = [
      rotateNormPoint({ x: r.x, y: r.y }, t),
      rotateNormPoint({ x: r.x + r.w, y: r.y }, t),
      rotateNormPoint({ x: r.x, y: r.y + r.h }, t),
      rotateNormPoint({ x: r.x + r.w, y: r.y + r.h }, t)
    ];
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    const x = Math.min.apply(null, xs);
    const y = Math.min.apply(null, ys);
    return { x, y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
  }

  function rotateMarkStrokes(strokes, turns) {
    const t = ((Number(turns) || 0) % 4 + 4) % 4;
    if (!t) return strokes || [];
    return (strokes || []).map((st) => {
      if (!st) return st;
      const next = Object.assign({}, st);
      next.points = (st.points || []).map((p) => rotateNormPoint(p, t));
      return next;
    });
  }

  function rotateCurrentMarkPage(turns) {
    if (!markStudio) return;
    const t = ((Number(turns) || 0) % 4 + 4) % 4;
    if (!t) return;
    const i = markStudio.page;
    markStudio.origPages[i] = rotateCanvasTurns(markStudio.origPages[i], t);
    if (markStudio.bakedOrig && markStudio.bakedOrig[i]) {
      markStudio.bakedOrig[i] = rotateCanvasTurns(markStudio.bakedOrig[i], t);
    }
    if (markStudio.crops[i]) markStudio.crops[i] = rotateNormRect(markStudio.crops[i], t);
    rebuildMarkPageFromCrop(i);
    markStudio.strokes[i] = rotateMarkStrokes(markStudio.strokes[i], t);
    if (markStudio.cropHist && markStudio.cropHist[i]) {
      markStudio.cropHist[i] = markStudio.cropHist[i].map((h) => ({
        crop: h.crop ? rotateNormRect(h.crop, t) : null,
        strokes: rotateMarkStrokes(h.strokes, t),
        ocr: h.ocr
      }));
    }
    if (markStudio.redo && markStudio.redo.length) {
      markStudio.redo = rotateMarkStrokes(markStudio.redo, t);
    }
    if (markStudio.draft && markStudio.draft.points) {
      markStudio.draft = Object.assign({}, markStudio.draft, {
        points: markStudio.draft.points.map((p) => rotateNormPoint(p, t))
      });
    }
    if (cropRectValid(markStudio.cropRect)) markStudio.cropRect = rotateNormRect(markStudio.cropRect, t);
    markStudio.dirty = true;
    syncMarkCropUi();
    renderMarkPage();
  }

  function undoLastPageCrop() {
    if (!markStudio) return false;
    const i = markStudio.page;
    const hist = markStudio.cropHist && markStudio.cropHist[i];
    if (!hist || !hist.length) return false;
    const prev = hist.pop();
    markStudio.crops[i] = prev.crop;
    rebuildMarkPageFromCrop(i);
    markStudio.strokes[i] = prev.strokes || [];
    if (markStudio.ocr) markStudio.ocr[i] = prev.ocr || emptyOcrPage();
    markStudio.dirty = true;
    markStudio.cropRect = null;
    syncMarkCropUi();
    renderMarkPage();
    return true;
  }

  function markStrokeIsErase(st) {
    return !!(st && (st.tool === "eraser" || st.erase));
  }

  function paintMarkStroke(ctx, st, canvas) {
    const pts = (st && st.points) || [];
    if (!pts.length) return;
    const w = canvas.width;
    const h = canvas.height;
    const erase = markStrokeIsErase(st);
    ctx.save();
    if (erase) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "#000";
    } else {
      ctx.strokeStyle = st.color || "#dc2626";
    }
    ctx.lineWidth = Math.max(1.4, (st.width || (erase ? MARK_ERASE_WIDTHS.mid : MARK_WIDTHS.mid)) * w);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (st.dash && !erase) {
      const d = ctx.lineWidth * 2.4;
      ctx.setLineDash([d, d * 0.9]);
    } else {
      ctx.setLineDash([]);
    }
    if (st.tool === "circle" && pts.length >= 2) {
      let x0 = pts[0].x * w;
      let y0 = pts[0].y * h;
      let x1 = pts[pts.length - 1].x * w;
      let y1 = pts[pts.length - 1].y * h;
      if (st.lockCircle) {
        const side = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        x1 = x0 + side * (x1 >= x0 ? 1 : -1);
        y1 = y0 + side * (y1 >= y0 ? 1 : -1);
      }
      const rx = Math.abs(x1 - x0) / 2;
      const ry = Math.abs(y1 - y0) / 2;
      if (rx >= 0.4 || ry >= 0.4) {
        ctx.beginPath();
        ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.max(rx, 0.4), Math.max(ry, 0.4), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    if (pts.length === 1) ctx.lineTo(pts[0].x * w + 0.8, pts[0].y * h);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * w, pts[i].y * h);
    ctx.stroke();
    ctx.restore();
  }

  function paintMarkInkOnto(ctx, strokes, w, h, draft, baked) {
    const ink = document.createElement("canvas");
    ink.width = w;
    ink.height = h;
    const ictx = ink.getContext("2d");
    if (baked) ictx.drawImage(baked, 0, 0, w, h);
    (strokes || []).forEach((st) => paintMarkStroke(ictx, st, ink));
    if (draft) paintMarkStroke(ictx, draft, ink);
    ctx.drawImage(ink, 0, 0);
  }

  function currentMarkStrokes() {
    if (!markStudio) return [];
    return (markStudio.strokes[markStudio.page] || []);
  }

  function emptyOcrPage() {
    return { raw: "", fixed: "", edited: "", words: [], applied: false };
  }

  function drawMarkInk() {
    if (!markStudio) return;
    const ink = $("mark-ink");
    if (!ink) return;
    const ctx = ink.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ink.width, ink.height);
    const baked = markStudio.baked && markStudio.baked[markStudio.page];
    if (baked) ctx.drawImage(baked, 0, 0, ink.width, ink.height);
    currentMarkStrokes().forEach((st) => paintMarkStroke(ctx, st, ink));
    if (markStudio.draft) paintMarkStroke(ctx, markStudio.draft, ink);
  }

  function renderMarkPage() {
    if (!markStudio) return;
    const page = markStudio.pages[markStudio.page];
    const wrap = $("mark-page");
    const pdfC = $("mark-pdf");
    const inkC = $("mark-ink");
    const stage = $("mark-stage");
    if (!page || !wrap || !pdfC || !inkC || !stage) return;
    const cssW = Math.max(280, Math.round((stage.clientWidth - 32) * markStudio.zoom));
    const cssH = Math.round(cssW * page.height / page.width);
    wrap.style.width = cssW + "px";
    wrap.style.height = cssH + "px";
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    [pdfC, inkC].forEach((c) => {
      c.style.width = cssW + "px";
      c.style.height = cssH + "px";
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
    });
    const ctx = pdfC.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(page, 0, 0, cssW, cssH);
    drawMarkInk();
    if ($("mark-page-lab")) {
      $("mark-page-lab").textContent = (markStudio.page + 1) + " / " + markStudio.pages.length;
    }
    if ($("mark-zoom-lab")) {
      $("mark-zoom-lab").textContent = Math.round(markStudio.zoom * 100) + "%";
    }
    renderMarkCrop();
  }

  function markOverlayOpen() {
    return !!(markStudio && $("mark-overlay") && !$("mark-overlay").hidden);
  }

  function setMarkZoom(next) {
    if (!markStudio) return;
    const z = Math.min(3.2, Math.max(0.5, Math.round(Number(next) * 100) / 100));
    if (z === markStudio.zoom) return;
    markStudio.zoom = z;
    renderMarkPage();
  }

  function pinMarkChrome() {
    const chrome = $("mark-chrome");
    const overlay = $("mark-overlay");
    const vv = window.visualViewport;
    if (!chrome || !overlay) return;
    const scale = (vv && vv.scale) || 1;
    const dock = $("mark-dock");
    if (!markOverlayOpen() || scale === 1) {
      chrome.style.transform = "";
      chrome.style.width = "";
      if (dock) {
        dock.style.transform = "";
        dock.style.width = "";
      }
      return;
    }
    chrome.style.transformOrigin = "top left";
    chrome.style.transform = "scale(" + (1 / scale) + ")";
    chrome.style.width = (overlay.clientWidth * scale) + "px";
    if (dock) {
      dock.style.transformOrigin = "bottom left";
      dock.style.transform = "scale(" + (1 / scale) + ")";
      dock.style.width = (overlay.clientWidth * scale) + "px";
    }
  }

  function syncMarkTools() {
    if (!markStudio) return;
    const on = (id, yes) => { if ($(id)) $(id).classList.toggle("on", !!yes); };
    on("mark-tool-pen", markStudio.tool === "pen" && !markStudio.cropOn);
    on("mark-tool-line", markStudio.tool === "line" && !markStudio.cropOn);
    on("mark-tool-circle", markStudio.tool === "circle" && !markStudio.cropOn);
    on("mark-tool-eraser", markStudio.tool === "eraser" && !markStudio.cropOn);
    on("mark-crop", !!markStudio.cropOn);
    on("mark-dash", markStudio.dash);
    const usingErase = markStudio.tool === "eraser";
    const widths = usingErase ? MARK_ERASE_WIDTHS : MARK_WIDTHS;
    const curW = usingErase ? markStudio.eraseWidth : markStudio.width;
    on("mark-w1", curW === widths.thin);
    on("mark-w2", curW === widths.mid);
    on("mark-w3", curW === widths.thick);
    const host = $("mark-colors");
    if (host) {
      host.querySelectorAll(".mark-swatch").forEach((btn) => {
        btn.classList.toggle("on", markStudio.tool !== "eraser" && btn.getAttribute("data-color") === markStudio.color);
      });
    }
  }

  function pushMarkStroke(st) {
    if (!markStudio || !st || !st.points || !st.points.length) return;
    if (!markStudio.strokes[markStudio.page]) markStudio.strokes[markStudio.page] = [];
    markStudio.strokes[markStudio.page].push(st);
    markStudio.redo = [];
    markStudio.dirty = true;
  }

  function isFineMouse() {
    try {
      return window.matchMedia("(pointer: fine)").matches && window.matchMedia("(hover: hover)").matches;
    } catch {
      return true;
    }
  }

  function syncMarkShell() {
    const ov = $("mark-overlay");
    if (!ov) return;
    const mouse = isFineMouse();
    ov.classList.toggle("is-mouse", mouse);
    ov.classList.toggle("is-touch", !mouse);
  }

  function markCanDraw(ev) {
    if (!markStudio) return false;
    const type = (ev && ev.pointerType) || "mouse";
    if (type === "mouse") return true;
    if (type === "pen") {
      markStudio.sawPen = true;
      return true;
    }
    if (markStudio.sawPen) return false;
    if (markStudio.cropOn) return true;
    return !!markStudio.drawOn;
  }

  function markShouldLockGestures() {
    return !!(markStudio && (
      markStudio.drawOn ||
      markStudio.cropOn ||
      markStudio.sawPen ||
      markStudio.penDown ||
      markStudio.draft ||
      markStudio.cropHandle
    ));
  }

  function touchIsStylus(t) {
    return !!(t && (t.touchType === "stylus" || t.touchType === "pen"));
  }

  function eventHasStylus(ev) {
    if (!ev) return false;
    if (ev.pointerType === "pen") return true;
    const lists = [ev.touches, ev.changedTouches, ev.targetTouches];
    for (let i = 0; i < lists.length; i++) {
      const touches = lists[i];
      if (!touches) continue;
      for (let j = 0; j < touches.length; j++) {
        if (touchIsStylus(touches[j])) return true;
      }
    }
    return false;
  }

  function applyMarkStageTouchAction() {
    const stage = $("mark-stage");
    const ov = $("mark-overlay");
    if (!stage) return;
    const mouse = isFineMouse();
    const lock = !mouse || markShouldLockGestures();
    stage.style.touchAction = lock ? "none" : "pan-x pan-y";
    stage.style.overscrollBehavior = "none";
    stage.style.overflow = "";
    if (ov) {
      ov.style.touchAction = lock ? "none" : "";
      ov.style.overscrollBehavior = "none";
    }
  }

  function setMarkStudioOpenClass(on) {
    document.body.classList.toggle("mark-studio-open", !!on);
  }

  function syncMarkDrawMode() {
    if (!markStudio) return;
    const ink = $("mark-ink");
    const lock = $("mark-draw-lock");
    const ov = $("mark-overlay");
    const mouse = isFineMouse();
    const drawing = mouse || markStudio.drawOn || markStudio.sawPen || markStudio.cropOn;
    if (ink) {
      ink.style.touchAction = "none";
      ink.style.cursor = markStudio.cropOn
        ? "crosshair"
        : (drawing ? (markStudio.tool === "eraser" ? "cell" : "crosshair") : "grab");
    }
    if (ov) {
      ov.classList.toggle("is-drawing", !!(markStudio.drawOn || markStudio.cropOn || markStudio.draft || markStudio.cropHandle));
      ov.classList.toggle("is-pen", !!markStudio.sawPen);
      ov.classList.toggle("is-erase", markStudio.tool === "eraser" && !markStudio.cropOn);
    }
    applyMarkStageTouchAction();
    if (lock) {
      lock.classList.toggle("on", !!markStudio.drawOn);
      lock.textContent = markStudio.drawOn
        ? t("批改中（再按鎖定）", "Marking on (tap to lock)")
        : t("開始批改", "Start marking");
    }
  }

  function markHasUnsaved() {
    if (!markStudio || markStudio.demo) return false;
    if (markStudio.dirty) return true;
    const strokes = (markStudio.strokes || []).some((arr) => arr && arr.length);
    const cropped = (markStudio.crops || []).some((_, i) => pageHasAppliedCrop(i));
    return !!(strokes || cropped);
  }

  function requestCloseMarkStudio() {
    if (markHasUnsaved() && !window.confirm(t(
      "這次批改尚未保存。關閉會放棄未保存的筆跡與裁邊。確定關閉？",
      "This marking is not saved. Close and discard unsaved strokes and crops?"
    ))) return;
    closeMarkStudio();
  }

  function spliceMarkSessionPage(i) {
    if (!markStudio) return;
    ["pages", "origPages", "baked", "bakedOrig", "strokes", "ocr", "crops", "cropHist"].forEach((key) => {
      if (Array.isArray(markStudio[key])) markStudio[key].splice(i, 1);
    });
  }

  function deleteCurrentMarkPage() {
    if (!markStudio) return;
    const n = markStudio.pages.length;
    if (n <= 1) {
      if (!window.confirm(t(
        "這是批改中最後一頁。刪除後會關閉批改而不保存。學生原件不會刪除。確定？",
        "This is the last marking page. Deleting it will close the studio without saving. Student originals are not deleted. Continue?"
      ))) return;
      closeMarkStudio();
      status(t("已關閉批改，未保存。學生原件仍在。", "Marking closed without saving. Student originals remain."));
      return;
    }
    if (!window.confirm(t(
      "從今次批改刪除此頁？學生原件不會刪除。保存後老師批改 PDF 會少一頁。",
      "Remove this page from this marking session? Student originals are not deleted. After save, the teacher-mark PDF will have one fewer page."
    ))) return;
    const i = markStudio.page;
    spliceMarkSessionPage(i);
    markStudio.page = Math.min(i, markStudio.pages.length - 1);
    markStudio.redo = [];
    markStudio.draft = null;
    markStudio.cropRect = markStudio.cropOn ? { x: 0.06, y: 0.06, w: 0.88, h: 0.88 } : null;
    markStudio.cropHandle = null;
    markStudio.cropStart = null;
    markStudio.dirty = true;
    renderMarkPage();
    syncMarkCropUi();
  }

  function bindMarkStudioOnce() {
    if (bindMarkStudioOnce.done) return;
    bindMarkStudioOnce.done = true;
    const colors = $("mark-colors");
    if (colors) {
      colors.innerHTML = MARK_COLORS.map((c) =>
        '<button type="button" class="mark-swatch" data-color="' + c.hex + '" style="background:' + c.hex + '" title="' + c.id + '"></button>'
      ).join("");
      colors.onclick = (e) => {
        const btn = e.target.closest("[data-color]");
        if (!btn || !markStudio) return;
        markStudio.color = btn.getAttribute("data-color");
        if (markStudio.tool === "eraser") markStudio.tool = "pen";
        if (markStudio.cropOn) setMarkCropOn(false);
        else {
          syncMarkTools();
          syncMarkHint();
          syncMarkDrawMode();
        }
      };
    }
    const setTool = (tool) => () => {
      if (!markStudio) return;
      markStudio.tool = tool;
      if (markStudio.cropOn) setMarkCropOn(false);
      else {
        syncMarkTools();
        syncMarkHint();
        syncMarkDrawMode();
      }
    };
    if ($("mark-tool-pen")) $("mark-tool-pen").onclick = setTool("pen");
    if ($("mark-tool-line")) $("mark-tool-line").onclick = setTool("line");
    if ($("mark-tool-circle")) $("mark-tool-circle").onclick = setTool("circle");
    if ($("mark-tool-eraser")) $("mark-tool-eraser").onclick = setTool("eraser");
    if ($("mark-crop")) $("mark-crop").onclick = () => setMarkCropOn(!(markStudio && markStudio.cropOn));
    if ($("mark-crop-apply")) $("mark-crop-apply").onclick = () => applyMarkCrop();
    if ($("mark-crop-reset")) $("mark-crop-reset").onclick = () => resetMarkCrop();
    if ($("mark-rot-left")) $("mark-rot-left").onclick = () => rotateCurrentMarkPage(3);
    if ($("mark-rot-right")) $("mark-rot-right").onclick = () => rotateCurrentMarkPage(1);
    if ($("mark-dash")) $("mark-dash").onclick = () => { if (markStudio) { markStudio.dash = !markStudio.dash; syncMarkTools(); } };
    const setMarkWidth = (key) => () => {
      if (!markStudio) return;
      if (markStudio.tool === "eraser") markStudio.eraseWidth = MARK_ERASE_WIDTHS[key];
      else markStudio.width = MARK_WIDTHS[key];
      syncMarkTools();
    };
    if ($("mark-w1")) $("mark-w1").onclick = setMarkWidth("thin");
    if ($("mark-w2")) $("mark-w2").onclick = setMarkWidth("mid");
    if ($("mark-w3")) $("mark-w3").onclick = setMarkWidth("thick");
    if ($("mark-undo")) $("mark-undo").onclick = () => {
      if (!markStudio) return;
      if (markStudio.cropOn && markStudio.cropRect) {
        markStudio.cropRect = null;
        syncMarkCropUi();
        return;
      }
      const list = currentMarkStrokes();
      if (list.length) {
        markStudio.redo.push(list.pop());
        drawMarkInk();
        return;
      }
      undoLastPageCrop();
    };
    if ($("mark-redo")) $("mark-redo").onclick = () => {
      if (!markStudio) return;
      if (!markStudio.redo.length) return;
      currentMarkStrokes().push(markStudio.redo.pop());
      drawMarkInk();
    };
    if ($("mark-draw-lock")) {
      $("mark-draw-lock").onclick = () => {
        if (!markStudio) return;
        markStudio.drawOn = !markStudio.drawOn;
        syncMarkDrawMode();
      };
    }
    if ($("mark-zoom-in")) $("mark-zoom-in").onclick = () => setMarkZoom((markStudio && markStudio.zoom || 1) + 0.25);
    if ($("mark-zoom-out")) $("mark-zoom-out").onclick = () => setMarkZoom((markStudio && markStudio.zoom || 1) - 0.25);
    if ($("mark-zoom-fit")) $("mark-zoom-fit").onclick = () => setMarkZoom(1);
    if ($("mark-prev")) $("mark-prev").onclick = () => {
      if (!markStudio || markStudio.page <= 0) return;
      markStudio.page -= 1;
      markStudio.redo = [];
      markStudio.cropRect = markStudio.cropOn ? { x: 0.06, y: 0.06, w: 0.88, h: 0.88 } : null;
      markStudio.cropHandle = null;
      markStudio.cropStart = null;
      renderMarkPage();
      syncMarkCropUi();
    };
    if ($("mark-next")) $("mark-next").onclick = () => {
      if (!markStudio || markStudio.page >= markStudio.pages.length - 1) return;
      markStudio.page += 1;
      markStudio.redo = [];
      markStudio.cropRect = markStudio.cropOn ? { x: 0.06, y: 0.06, w: 0.88, h: 0.88 } : null;
      markStudio.cropHandle = null;
      markStudio.cropStart = null;
      renderMarkPage();
      syncMarkCropUi();
    };
    if ($("mark-del-page")) $("mark-del-page").onclick = () => deleteCurrentMarkPage();
    if ($("mark-close")) $("mark-close").onclick = () => requestCloseMarkStudio();
    if ($("mark-save")) $("mark-save").onclick = () => saveMarkStudio();
    const ink = $("mark-ink");
    if (ink) {
      ink.style.touchAction = "none";
      ink.onpointerdown = (ev) => {
        if (!markStudio || ev.button) return;
        if (ev.pointerType === "pen") {
          markStudio.sawPen = true;
          markStudio.penDown = true;
          syncMarkDrawMode();
        }
        if (!markCanDraw(ev)) {
          if (ev.pointerType === "touch") {
            const stage = $("mark-stage");
            if (stage) {
              ev.preventDefault();
              ink.setPointerCapture(ev.pointerId);
              markFingerPan = {
                id: ev.pointerId,
                x: ev.clientX,
                y: ev.clientY,
                sl: stage.scrollLeft,
                st: stage.scrollTop
              };
            }
          }
          return;
        }
        ev.preventDefault();
        try { ev.stopPropagation(); } catch (_) {}
        ink.setPointerCapture(ev.pointerId);
        const p = markPagePos(ev, ink);
        if (markStudio.cropOn) {
          const h = cropHandleAt(p) || "new";
          markStudio.cropHandle = h;
          markStudio.cropStart = {
            p,
            rect: markStudio.cropRect ? Object.assign({}, markStudio.cropRect) : null
          };
          if (h === "new") markStudio.cropRect = { x: p.x, y: p.y, w: 0, h: 0 };
          renderMarkCrop();
          syncMarkCropUi();
          syncMarkDrawMode();
          return;
        }
        markStudio.draft = {
          tool: markStudio.tool,
          erase: markStudio.tool === "eraser",
          color: markStudio.color,
          width: markStudio.tool === "eraser" ? markStudio.eraseWidth : markStudio.width,
          dash: markStudio.tool === "eraser" ? false : markStudio.dash,
          lockCircle: false,
          points: [p]
        };
        syncMarkDrawMode();
        drawMarkInk();
      };
      ink.onpointermove = (ev) => {
        if (!markStudio) return;
        if (markFingerPan && ev.pointerId === markFingerPan.id) {
          ev.preventDefault();
          const stage = $("mark-stage");
          if (stage) {
            stage.scrollLeft = markFingerPan.sl - (ev.clientX - markFingerPan.x);
            stage.scrollTop = markFingerPan.st - (ev.clientY - markFingerPan.y);
          }
          return;
        }
        if (ev.pointerType === "pen" || markStudio.draft || markStudio.cropHandle) ev.preventDefault();
        if (markStudio.cropOn) {
          const p = markPagePos(ev, ink);
          if (markStudio.cropHandle) {
            const start = markStudio.cropStart || { p, rect: null };
            markStudio.cropRect = applyCropHandle(start.rect, markStudio.cropHandle, start.p, p);
            renderMarkCrop();
            if ($("mark-crop-apply")) $("mark-crop-apply").disabled = !cropRectValid(markStudio.cropRect);
          } else {
            ink.style.cursor = cropCursor(cropHandleAt(p));
          }
          return;
        }
        if (!markStudio.draft) return;
        const p = markPagePos(ev, ink);
        if (markStudio.tool === "line" || markStudio.tool === "circle") {
          markStudio.draft.points = [markStudio.draft.points[0], p];
          if (markStudio.tool === "circle") markStudio.draft.lockCircle = !!ev.shiftKey;
        } else markStudio.draft.points.push(p);
        drawMarkInk();
      };
      const endDraw = (ev) => {
        if (!markStudio) return;
        if (ev && markFingerPan && ev.pointerId === markFingerPan.id) {
          ev.preventDefault();
          markFingerPan = null;
          return;
        }
        if (ev && ev.pointerType === "pen") markStudio.penDown = false;
        if (markStudio.cropOn && markStudio.cropHandle) {
          if (ev) ev.preventDefault();
          if (!cropRectValid(markStudio.cropRect)) {
            markStudio.cropRect = (markStudio.cropStart && markStudio.cropStart.rect) || null;
          }
          markStudio.cropHandle = null;
          markStudio.cropStart = null;
          syncMarkCropUi();
          syncMarkDrawMode();
          return;
        }
        if (!markStudio.draft) {
          syncMarkDrawMode();
          return;
        }
        if (ev) ev.preventDefault();
        if (markStudio.draft.tool === "circle") markStudio.draft.lockCircle = !!(ev && ev.shiftKey);
        pushMarkStroke(markStudio.draft);
        markStudio.draft = null;
        syncMarkDrawMode();
        drawMarkInk();
      };
      ink.onpointerup = endDraw;
      ink.onpointercancel = endDraw;
      ink.addEventListener("touchmove", (ev) => {
        if (!markOverlayOpen() || isFineMouse()) return;
        ev.preventDefault();
      }, { passive: false });
    }
    const overlay = $("mark-overlay");
    if (overlay) {
      overlay.addEventListener("wheel", (ev) => {
        if (!markOverlayOpen() || !(ev.ctrlKey || ev.metaKey)) return;
        ev.preventDefault();
        setMarkZoom(markStudio.zoom + (ev.deltaY > 0 ? -0.1 : 0.1));
      }, { passive: false });
      let pinch = 0;
      const blockSafariZoom = (ev) => {
        if (!markOverlayOpen()) return;
        ev.preventDefault();
      };
      ["gesturestart", "gesturechange", "gestureend"].forEach((name) => {
        overlay.addEventListener(name, blockSafariZoom);
      });
      const stage = $("mark-stage");
      const touchOpts = { passive: false, capture: true };
      if (stage) {
        stage.addEventListener("pointerdown", (ev) => {
          if (!markStudio || ev.button) return;
          if (ink && (ev.target === ink || ink.contains(ev.target))) return;
          if (ev.pointerType === "pen") {
            markStudio.sawPen = true;
            markStudio.penDown = true;
            syncMarkDrawMode();
            ev.preventDefault();
            return;
          }
          if (ev.pointerType !== "touch" || markCanDraw(ev)) return;
          ev.preventDefault();
          try { stage.setPointerCapture(ev.pointerId); } catch (_) {}
          markFingerPan = {
            id: ev.pointerId,
            x: ev.clientX,
            y: ev.clientY,
            sl: stage.scrollLeft,
            st: stage.scrollTop
          };
        });
        stage.addEventListener("pointermove", (ev) => {
          if (!markFingerPan || ev.pointerId !== markFingerPan.id) return;
          ev.preventDefault();
          stage.scrollLeft = markFingerPan.sl - (ev.clientX - markFingerPan.x);
          stage.scrollTop = markFingerPan.st - (ev.clientY - markFingerPan.y);
        });
        const endStagePan = (ev) => {
          if (markFingerPan && (!ev || ev.pointerId === markFingerPan.id)) markFingerPan = null;
          if (ev && ev.pointerType === "pen" && markStudio) {
            markStudio.penDown = false;
            syncMarkDrawMode();
          }
        };
        stage.addEventListener("pointerup", endStagePan);
        stage.addEventListener("pointercancel", endStagePan);
        stage.addEventListener("touchstart", (ev) => {
          if (!markOverlayOpen() || isFineMouse()) return;
          if (eventHasStylus(ev) && markStudio) {
            markStudio.sawPen = true;
            markStudio.penDown = true;
            syncMarkDrawMode();
          }
          if (ev.touches.length > 1) {
            markFingerPan = null;
            ev.preventDefault();
            if (
              ev.touches.length === 2 &&
              !eventHasStylus(ev) &&
              markStudio &&
              !markStudio.drawOn &&
              !markStudio.cropOn &&
              !markStudio.draft
            ) {
              pinch = Math.hypot(
                ev.touches[0].clientX - ev.touches[1].clientX,
                ev.touches[0].clientY - ev.touches[1].clientY
              );
            } else {
              pinch = 0;
            }
          } else {
            pinch = 0;
          }
        }, touchOpts);
        stage.addEventListener("touchmove", (ev) => {
          if (!markOverlayOpen() || isFineMouse()) return;
          ev.preventDefault();
          if (
            ev.touches.length === 2 &&
            pinch &&
            !eventHasStylus(ev) &&
            markStudio &&
            !markStudio.drawOn &&
            !markStudio.cropOn &&
            !markStudio.draft
          ) {
            const d = Math.hypot(
              ev.touches[0].clientX - ev.touches[1].clientX,
              ev.touches[0].clientY - ev.touches[1].clientY
            );
            setMarkZoom(markStudio.zoom * (d / pinch));
            pinch = d;
          }
        }, touchOpts);
      }
    }
    const onView = () => {
      if (!markOverlayOpen()) return;
      syncMarkShell();
      syncMarkDrawMode();
      pinMarkChrome();
      renderMarkPage();
    };
    window.addEventListener("resize", onView);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", onView);
      window.visualViewport.addEventListener("scroll", pinMarkChrome);
    }
    try {
      const onPtrChange = () => {
        if (!markOverlayOpen()) return;
        syncMarkShell();
        syncMarkDrawMode();
      };
      const mqFine = window.matchMedia("(pointer: fine)");
      const mqHover = window.matchMedia("(hover: hover)");
      if (mqFine.addEventListener) {
        mqFine.addEventListener("change", onPtrChange);
        mqHover.addEventListener("change", onPtrChange);
      } else {
        mqFine.addListener(onPtrChange);
        mqHover.addListener(onPtrChange);
      }
    } catch (_) {}
    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && markOverlayOpen()) requestCloseMarkStudio();
    });
  }

  function closeMarkStudio() {
    const ov = $("mark-overlay");
    if (ov) {
      ov.hidden = true;
      ov.classList.remove("is-drawing", "is-pen", "is-erase");
      ov.style.touchAction = "";
      ov.style.overscrollBehavior = "";
    }
    const chrome = $("mark-chrome");
    if (chrome) {
      chrome.style.transform = "";
      chrome.style.width = "";
    }
    const dock = $("mark-dock");
    if (dock) {
      dock.style.transform = "";
      dock.style.width = "";
    }
    const stage = $("mark-stage");
    if (stage) {
      stage.style.overflow = "";
      stage.style.touchAction = "";
    }
    const cropLayer = $("mark-crop-layer");
    if (cropLayer) cropLayer.hidden = true;
    markFingerPan = null;
    markStudio = null;
    setMarkStudioOpenClass(false);
  }

  function openMarkStudio(opts) {
    bindMarkStudioOnce();
    const pages = (opts && opts.pages) || [];
    if (!pages.length) {
      status(t("沒有可合併的頁面。", "No pages to merge."), true);
      return;
    }
    const bakedIn = (opts && opts.baked && opts.baked.length) ? opts.baked : null;
    markStudio = {
      assignment: opts.assignment || null,
      stno: opts.stno || "",
      demo: !!opts.demo,
      pages,
      origPages: pages.slice(),
      baked: bakedIn,
      bakedOrig: bakedIn ? bakedIn.slice() : null,
      crops: pages.map(() => null),
      cropHist: pages.map(() => []),
      cropOn: false,
      cropRect: null,
      cropHandle: null,
      cropStart: null,
      page: 0,
      zoom: 1,
      tool: "pen",
      dash: false,
      color: MARK_COLORS[0].hex,
      width: MARK_WIDTHS.mid,
      eraseWidth: MARK_ERASE_WIDTHS.mid,
      strokes: pages.map(() => []),
      ocr: pages.map(() => emptyOcrPage()),
      redo: [],
      draft: null,
      dirty: false,
      drawOn: isFineMouse(),
      sawPen: false,
      penDown: false,
      stageScroll: null
    };
    if ($("mark-title")) {
      $("mark-title").textContent = opts.title || t("批改掃描 PDF", "Mark scan PDF");
    }
    if ($("mark-tool-pen")) $("mark-tool-pen").textContent = t("畫筆", "Pen");
    if ($("mark-tool-line")) $("mark-tool-line").textContent = t("間尺／直線", "Ruler / line");
    if ($("mark-tool-circle")) $("mark-tool-circle").textContent = t("圓／橢圓", "Circle / oval");
    if ($("mark-tool-eraser")) $("mark-tool-eraser").textContent = t("擦膠", "Eraser");
    if ($("mark-dash")) $("mark-dash").textContent = t("虛線", "Dashed");
    if ($("mark-w1")) $("mark-w1").textContent = t("幼", "Thin");
    if ($("mark-w2")) $("mark-w2").textContent = t("中", "Mid");
    if ($("mark-w3")) $("mark-w3").textContent = t("粗", "Thick");
    if ($("mark-undo")) $("mark-undo").textContent = t("還原", "Undo");
    if ($("mark-redo")) $("mark-redo").textContent = t("重做", "Redo");
    if ($("mark-zoom-fit")) $("mark-zoom-fit").textContent = t("適寬", "Fit");
    if ($("mark-prev")) $("mark-prev").textContent = t("上一頁", "Prev");
    if ($("mark-next")) $("mark-next").textContent = t("下一頁", "Next");
    if ($("mark-del-page")) $("mark-del-page").textContent = t("刪除此頁", "Delete this page");
    if ($("mark-save")) $("mark-save").textContent = markStudio.demo
      ? t("示範：可畫，不入帳", "Demo: draw only")
      : t("保存老師批改檔", "Save teacher mark");
    if ($("mark-close")) $("mark-close").textContent = t("關閉", "Close");
    if ($("mark-crop")) $("mark-crop").textContent = t("裁邊", "Crop");
    if ($("mark-crop-apply")) $("mark-crop-apply").textContent = t("套用裁邊", "Apply crop");
    if ($("mark-crop-reset")) $("mark-crop-reset").textContent = t("重設裁邊", "Reset crop");
    if ($("mark-rot-left")) $("mark-rot-left").textContent = t("左轉", "Rotate left");
    if ($("mark-rot-right")) $("mark-rot-right").textContent = t("右轉", "Rotate right");
    syncMarkHint();
    if ($("mark-save")) $("mark-save").disabled = !!markStudio.demo;
    syncMarkShell();
    syncMarkDrawMode();
    $("mark-overlay").hidden = false;
    setMarkStudioOpenClass(true);
    syncMarkTools();
    syncMarkCropUi();
    pinMarkChrome();
    renderMarkPage();
  }

  async function flattenMarkPages() {
    if (!markStudio) return [];
    const out = [];
    for (let i = 0; i < markStudio.pages.length; i++) {
      const src = markStudio.pages[i];
      const w = Math.min(1600, src.width || 1240);
      const h = Math.round(w * src.height / src.width);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
      paintMarkInkOnto(ctx, markStudio.strokes[i] || [], w, h, null, markStudio.baked && markStudio.baked[i]);
      out.push(c);
    }
    return out;
  }

  async function saveMarkStudio() {
    if (!markStudio || markStudio.demo) return;
    const asg = markStudio.assignment;
    const stno = markStudio.stno;
    if (!asg || !stno) {
      status(t("未能保存：缺少作業或學號。", "Cannot save: missing assignment or class no."), true);
      return;
    }
    status(t("正在保存老師批改檔…", "Saving teacher mark…"));
    try {
      const pages = await flattenMarkPages();
      const blob = canvasesToPdfBlob(pages);
      if (blob.size > FILE_MAX) {
        status(t("批改檔超過 100MB，請減少頁數或再試。", "The marked file is over 100MB. Use fewer pages and try again."), true);
        return;
      }
      const file = new File([blob], "HTMS-mark-" + stno + ".pdf", { type: "application/pdf" });
      const rec = {
        id: uid(),
        assignmentId: asg.id,
        stno,
        fileName: file.name,
        mime: "application/pdf",
        source: "teacher-mark",
        kind: "mark",
        at: new Date().toISOString()
      };
      await persistSubmissionFile(rec, file);
      if (!fileHref(rec)) {
        rec.fileUrl = URL.createObjectURL(file);
        rec.url = rec.fileUrl;
      }
      upsertFileMeta(state, rec);
      saveState(state);
      markStudio.dirty = false;
      closeMarkStudio();
      scoresOpenStno = stno;
      teacherTab = "scores";
      status(t("已保存老師批改檔。按「發還已改卷」後學生才看得到。", "Teacher mark saved. Students see it after you tap Return marked scripts.") + teacherReturnHint(asg, true));
      renderApp();
    } catch (err) {
      status(t("保存失敗。請再試一次。", "Save failed. Please try again."), true);
    }
  }

  async function startMergeMark(assignment, stno, tryId, pickedIds) {
    const recs = pickedIds
      ? recsBySelectedIds(assignment, stno, pickedIds)
      : mergeRecsForStudent(assignment, stno, tryId || "");
    if (!recs.length) {
      status(pickedIds
        ? t("請先勾選要合併的原件。", "Tick the original files to merge first.")
        : (tryId
          ? t("這一次沒有對應的上載原件。", "This attempt has no matching uploaded original.")
          : t("此生尚未有可合併的上載原件。", "This student has no uploaded originals to merge.")), true);
      return;
    }
    status(t("正在合併成黑白掃描 PDF…", "Merging into a black-and-white scan PDF…"));
    try {
      const pages = await recsToScanPages(recs);
      if (!pages.length) {
        status(t("讀不到原件。請學生再上載，或稍後再試。", "Could not read the originals. Ask the student to upload again, or try later."), true);
        return;
      }
      status("");
      scoresOpenStno = stno;
      openMarkStudio({
        assignment,
        stno,
        pages,
        title: t("批改 ", "Mark ") + stno
      });
    } catch {
      status(t("合併失敗。請確認已載入 PDF 工具後再試。", "Merge failed. Reload the page and try again."), true);
    }
  }

  async function startContinueMark(assignment, rec) {
    if (!rec) return;
    status(t("正在開啟批改檔…", "Opening marked file…"));
    try {
      const blob = await storedFileBlob(rec);
      if (!blob) {
        status(t("讀不到這份批改檔。", "Could not open this marked file."), true);
        return;
      }
      const file = new File([blob], rec.fileName || "mark.pdf", { type: rec.mime || blob.type || "application/pdf" });
      const baked = await fileToCanvases(file);
      if (!baked.length) {
        status(t("讀不到這份批改檔。", "Could not open this marked file."), true);
        return;
      }
      let origPages = [];
      const origRecs = mergeRecsForStudent(assignment, rec.stno) || markableScriptRecs(assignment && assignment.id, rec.stno);
      if (origRecs.length) {
        try { origPages = await recsToScanPages(origRecs); } catch (_) {}
      }
      const pages = [];
      const marks = [];
      baked.forEach((ref, i) => {
        try {
          const split = splitBakedInk(ref, fitOriginalToBaked(origPages[i], ref));
          pages.push(split.base);
          marks.push(split.marks);
        } catch (_) {
          pages.push(ref);
          const blank = document.createElement("canvas");
          blank.width = ref.width || 8;
          blank.height = ref.height || 8;
          marks.push(blank);
        }
      });
      status("");
      scoresOpenStno = rec.stno || "";
      openMarkStudio({
        assignment,
        stno: rec.stno,
        pages,
        baked: marks,
        title: t("續改 ", "Continue ") + (rec.stno || "")
      });
    } catch {
      status(t("開啟失敗。", "Could not open the file."), true);
    }
  }

  async function processOfficialAnswerFiles(fileList) {
    const assignment = selectedAssignment("t-asg");
    if (!assignment) {
      const msg = t("請先選一份作業。", "Choose an assignment first.");
      status(msg, true);
      appPopup(msg, true);
      return;
    }
    const picked = [...(fileList || [])].filter(Boolean);
    if (!picked.length) return;
    const files = [];
    for (let i = 0; i < picked.length; i++) {
      const norm = await normalizeOfficialFile(picked[i]);
      if (norm.error === "zero") {
        const msg = t("讀到的檔是 0 KB，未能上載。", "The file is 0 KB, so it could not be uploaded.") + " " + driveFileHintText();
        status(msg, true);
        appPopup(msg, true);
        return;
      }
      if (norm.error === "too-large") {
        const msg = t("每檔最多 100MB。請縮小後再上載。", "Each file can be up to 100MB. Please shrink it and upload again.");
        status(msg, true);
        appPopup(msg, true);
        return;
      }
      if (norm.error || !norm.file) {
        const shown = norm.name ? " " + norm.name : "";
        const msg = t("未能讀取這份檔。請用 PNG、JPG 或 PDF。", "Could not read this file. Please use a PNG, JPG, or PDF.") + shown + " " + driveFileHintText();
        status(msg, true);
        appPopup(msg, true);
        return;
      }
      files.push(norm.file);
    }
    const confirmed = await confirmOfficialAnswerPreview(files);
    if (!confirmed) return;
    appBusy(t("正在上載全班答案卷到雲端…", "Uploading the class answer script to the cloud…"));
    status(t("正在上載全班答案卷到雲端…", "Uploading the class answer script to the cloud…"));
    holdRemotePullUntil = Date.now() + 120000;
    let saved = 0;
    let failMsg = "";
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const rec = {
          id: uid(),
          assignmentId: assignment.id,
          stno: "",
          fileName: file.name || "official-answer.pdf",
          mime: mimeOfFile(file) || file.type || "application/pdf",
          source: "official-answer",
          kind: "official",
          at: new Date().toISOString()
        };
        await persistSubmissionFile(rec, file);
        if (!cloudFileHref(fileHref(rec))) {
          failMsg = rec.fileError === "empty"
            ? t("讀到的檔是空的。", "The file was empty.") + " " + driveFileHintText()
            : rec.fileError === "local"
              ? t("尚未登入，未能上到雲端。", "You are not signed in, so the file could not reach the cloud.")
              : t("全班答案卷未能上到雲端。請檢查網絡後再試。", "The class answer script could not reach the cloud. Check the network and try again.");
          break;
        }
        upsertFileMeta(state, rec);
        saved += 1;
      }
    } catch {
      failMsg = failMsg || t("全班答案卷未能上到雲端。請檢查網絡後再試。", "The class answer script could not reach the cloud. Check the network and try again.");
    } finally {
      holdRemotePullUntil = 0;
    }
    if (!saved) {
      status(failMsg || t("上載失敗。", "Upload failed."), true);
      appPopup(failMsg || t("上載失敗。", "Upload failed."), true);
      return;
    }
    try { saveState(state); } catch {}
    renderApp();
    status("");
    const okMsg = saved === files.length
      ? t("已上載全班答案卷到雲端。按「發還已改卷」後學生才看得到。", "Class answer script is on the cloud. Students see it after you tap Return marked scripts.")
      : t("已上載 " + saved + " 份到雲端，其餘失敗。", saved + " file(s) reached the cloud; the rest failed.");
    appPopup(okMsg, saved !== files.length);
  }

  async function deleteOfficialAnswerFile(assignment, fileId) {
    if (getRole() !== "teacher" || !assignment || !fileId) return;
    const rec = officialAnswerRecs(assignment.id).find((f) => f && sameRecId(f.id, fileId))
      || (state.files || []).find((f) => f && sameRecId(f.id, fileId) && isOfficialAnswerSource(f.source));
    if (!rec || !isOfficialAnswerSource(rec.source)) {
      const msg = t("找不到這份全班答案卷。", "This class answer script was not found.");
      status(msg, true);
      appPopup(msg, true);
      return;
    }
    const ok = await appConfirm(
      t("確定刪除這份全班答案卷？發還後學生將不再看到它。", "Delete this class answer script? Students will no longer see it after scripts are returned."),
      { ok: t("確定刪除", "Delete"), cancel: t("取消", "Cancel") }
    );
    if (!ok) return;
    holdRemotePullUntil = Date.now() + 120000;
    status(t("正在從雲端刪除全班答案卷…", "Deleting the class answer script from the cloud…"));
    appBusy(t("正在從雲端刪除，請稍候。完成後才會顯示成功。", "Deleting from the cloud. Please wait. Success appears only after it is saved."));
    try {
      const remote = await pushRemote("deleteOfficialAnswer", {
        assignmentId: assignment.id,
        id: fileId
      });
      const accepted = !!(remote && (
        remote.dropped ||
        remote.error === "missing" ||
        (remote.ok && remote.error !== "timeout" && remote.error !== "save" && remote.error !== "network")
      ));
      if (!accepted) {
        holdRemotePullUntil = 0;
        const failMsg = t("未能從雲端刪除。請檢查網絡後再試。", "Could not delete from the cloud. Check the network and try again.");
        status(failMsg, true);
        appPopup(failMsg, true);
        return;
      }
      const deleted = Array.isArray(remote.deleted) && remote.deleted.length ? remote.deleted : [fileId];
      if (remote.state) state = mergeState(state, remote);
      dropLocalStudentFiles(deleted);
      try { saveState(state); } catch {}
      renderApp();
      holdRemotePullUntil = 0;
      status("");
      appPopup(t("已從雲端刪除全班答案卷。", "Class answer script deleted from the cloud."));
    } catch {
      holdRemotePullUntil = 0;
      const failMsg = t("未能從雲端刪除。請檢查網絡後再試。", "Could not delete from the cloud. Check the network and try again.");
      status(failMsg, true);
      appPopup(failMsg, true);
    }
  }

  function displayStudentName(acc) {
    const nick = String((acc && acc.name) || "").trim();
    const real = String((acc && acc.realName) || "").trim();
    if (real && nick && real !== nick) return nick + " (" + real + ")";
    return nick || real || "";
  }

  function officialListName(stno) {
    const want = String(stno || "").replace(/\.0$/, "");
    if (!want || !state || !Array.isArray(state.classLists)) return "";
    let nick = "";
    let real = "";
    state.classLists.forEach((row) => {
      if (!row || String(row.stno) !== want) return;
      if (!nick && row.name) nick = String(row.name).trim();
      if (!real && row.realName) real = String(row.realName).trim();
    });
    return displayStudentName({ name: nick, realName: real });
  }

  function lookupName(stno) {
    const want = String(stno || "").replace(/\.0$/, "");
    if (!want) return "";
    try {
      const hit = (roster || []).find((a) => String(a.stno || "").replace(/\.0$/, "") === want);
      if (hit) {
        const shown = displayStudentName(hit);
        if (shown) return shown;
      }
    } catch {}
    const listed = officialListName(want);
    if (listed) return listed;
    try {
      const plans = JSON.parse(localStorage.getItem("dse-econ-bafs-seating-plans") || "[]");
      for (let i = 0; i < plans.length; i++) {
        const students = plans[i].students || [];
        for (let j = 0; j < students.length; j++) {
          if (String(students[j].stno || "").replace(/\.0$/, "") === want) return students[j].name || "";
        }
      }
    } catch {}
    return "";
  }

  function markPts(markList, i) {
    const v = Array.isArray(markList) ? Number(markList[i]) : NaN;
    return Number.isFinite(v) && v >= 0 ? v : 1;
  }

  function mcMarkList(asg) {
    const n = (asg && asg.n) || 0;
    const custom = (asg && Array.isArray(asg.mcMarks)) ? asg.mcMarks : [];
    const each = Number(asg && asg.mcMarkEach);
    const fallback = Number.isFinite(each) && each > 0 ? each : 1;
    const out = [];
    for (let i = 0; i < n; i++) {
      const v = Number(custom[i]);
      out.push(Number.isFinite(v) && v >= 0 ? v : fallback);
    }
    return out;
  }

  function asgHasWritten(a) {
    return !!(a && a.hasWritten);
  }

  function asgHasMc(a) {
    return !!(a && a.hasMc !== false);
  }

  function asgSubmissionOnly(a) {
    return !!(a && a.submissionOnly);
  }

  function asgTypeLabel(a) {
    const kind = asgWorkType(a);
    const num = asgWorkNo(a);
    if (!kind && num == null) return "";
    if (!kind) return String(num);
    const meta = WORK_TYPES.find((x) => x.id === kind);
    const name = meta ? t(meta.zh, meta.en) : kind;
    if (num == null || num === 0) return name;
    return name + " " + num;
  }

  function asgMcSpecLabel(a) {
    const n = Math.max(0, Math.round(Number(a && a.n) || 0));
    if (!n) return t("0 題 MC", "0 MCQs");
    const marks = mcMarkList(a);
    const tot = marks.reduce((p, m) => p + m, 0);
    const same = marks.length && marks.every((m) => m === marks[0]);
    if (same) {
      const each = marks[0];
      return t(
        n + " 題 MC（每題 " + fmtMark(each) + " 分）",
        n + " MCQs (" + fmtMark(each) + (Number(each) === 1 ? " mark" : " marks") + " each)"
      );
    }
    return t(
      n + " 題 MC（各題佔分不同，共 " + fmtMark(tot) + " 分）",
      n + " MCQs (mixed marks, total " + fmtMark(tot) + ")"
    );
  }

  function asgWrittenSpecLabel(a) {
    if (writtenSchemeActive(a)) {
      const parts = writtenSchemeParts(a);
      if (parts.some((p) => p.sub)) {
        const nQ = new Set(parts.map((p) => String(p.q))).size || parts.length;
        const tot = writtenMaxOf(a);
        return t(
          nQ + " 題長題（含小分題，滿分 " + fmtMark(tot) + "）",
          nQ + " written question" + (nQ === 1 ? "" : "s") + " (with parts, full marks " + fmtMark(tot) + ")"
        );
      }
    }
    const maxes = writtenItemMaxes(a);
    const n = maxes.length;
    const tot = writtenMaxOf(a);
    const same = maxes.length && maxes.every((m) => m === maxes[0]) && maxes[0] > 0;
    if (same) {
      const each = maxes[0];
      if (n === 1) {
        return t("1 題長題（" + fmtMark(each) + " 分）", "a " + fmtMark(each) + "-mark written question");
      }
      return t(
        n + " 題長題（每題 " + fmtMark(each) + " 分）",
        n + " written questions (" + fmtMark(each) + " marks each)"
      );
    }
    if (tot > 0) {
      return t(
        n + " 題長題（滿分 " + fmtMark(tot) + "）",
        n + " written question" + (n === 1 ? "" : "s") + " (full marks " + fmtMark(tot) + ")"
      );
    }
    return t(n + " 題長題", n + " written question" + (n === 1 ? "" : "s"));
  }

  function asgCompositionLabel(a) {
    const hasMc = asgHasMc(a);
    const hasWr = asgHasWritten(a);
    const mc = hasMc ? asgMcSpecLabel(a) : t("沒有 MC", "No MCQs");
    const wr = hasWr ? asgWrittenSpecLabel(a) : t("沒有長題", "no written questions");
    let base;
    if (hasMc && hasWr) base = t(mc + "，另有 " + wr, mc + ", with " + wr);
    else if (hasWr) base = t(mc + "，" + wr, mc + ", with " + wr);
    else base = t(mc + "，" + wr, mc + ", " + wr);
    if (asgSubmissionOnly(a)) base += t(" · 只計已交，不設分數", " · submission only, no score");
    return base;
  }

  function asgSourceBits(a) {
    const bits = [];
    if (asgHasMc(a) && String((a && a.mcSource) || "").trim()) bits.push(String(a.mcSource).trim());
    if (asgHasWritten(a) && String((a && a.writtenSource) || "").trim()) bits.push(String(a.writtenSource).trim());
    return bits;
  }

  function asgShortMeta(a) {
    const bits = [];
    if (asgForm(a)) bits.push(formLabel(asgForm(a)));
    bits.push(subjectLabel(a.subject));
    const typeLab = asgTypeLabel(a);
    if (typeLab) bits.push(typeLab);
    const spec = asgCompositionLabel(a);
    if (spec) bits.push(spec);
    return bits.join(" · ");
  }

  function asgDeadlineIso(asg) {
    const raw = asg && asg.deadline;
    if (raw == null || raw === "") return "";
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
  }

  function asgDeadlinePassed(asg) {
    const iso = asgDeadlineIso(asg);
    if (!iso) return false;
    return Date.now() >= Date.parse(iso);
  }

  function lateTagHtml() {
    return ' <span class="late-tag">' + t("遲交", "Late") + "</span>";
  }

  function lateSubmitWarnText() {
    return t(
      "已過繳交期限，你仍可繳交，但老師可能會扣分／不會批改。",
      "The deadline has passed. You may still submit, but the teacher may deduct marks or not mark this work."
    );
  }

  function deadlineToLocalInput(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return "";
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function deadlineFromLocalInput(val) {
    const s = String(val || "").trim();
    if (!s) return "";
    const ms = Date.parse(s);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
  }

  function formatDeadlineWeekday(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return "";
    try {
      return new Date(ms).toLocaleDateString(lang === "en" ? "en-HK" : "zh-HK", { weekday: "long" });
    } catch {
      return "";
    }
  }

  function formatDeadlineWhen(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return "";
    const d = new Date(ms);
    const loc = lang === "en" ? "en-HK" : "zh-HK";
    const week = formatDeadlineWeekday(iso);
    let datePart = "";
    let timePart = "";
    try {
      datePart = d.toLocaleDateString(loc, { year: "numeric", month: "short", day: "numeric" });
      timePart = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    } catch {
      return d.toLocaleString();
    }
    if (week) {
      return lang === "en"
        ? datePart + " (" + week + "), " + timePart
        : datePart + "（" + week + "） " + timePart;
    }
    return datePart + " " + timePart;
  }

  function formatDueClock(msLeft) {
    const overdue = msLeft < 0;
    const abs = Math.abs(msLeft);
    const sec = Math.floor(abs / 1000) % 60;
    const min = Math.floor(abs / 60000) % 60;
    const hr = Math.floor(abs / 3600000) % 24;
    const day = Math.floor(abs / 86400000);
    const bits = [];
    if (day > 0) bits.push(day + t("日", "d"));
    if (day > 0 || hr > 0) bits.push(hr + t("小時", "h"));
    if (day === 0) bits.push(min + t("分", "min"));
    if (day === 0 && hr === 0) bits.push(sec + t("秒", "s"));
    return (overdue ? "+" : "") + bits.join(" ");
  }

  function asgDueHint(a) {
    const iso = asgDeadlineIso(a);
    if (!iso) return "";
    return Date.now() >= Date.parse(iso)
      ? t("已過期", "overdue")
      : t("即將到期", "due soon");
  }

  function assignmentCornerHref() {
    const origin = (typeof location !== "undefined" && location.origin) ? location.origin : "";
    return origin + "/econ_tools/mc_grader.html?lang=" + (lang === "en" ? "en" : "zh-hk");
  }

  function liveAsgRemindBits(asg) {
    const title = ($("a-title") && $("a-title").value.trim()) || (asg && asg.title) || t("未命名", "Untitled");
    const formId = ($("a-form") && $("a-form").value) || asgForm(asg);
    const subj = ($("a-subj") && $("a-subj").value) || (asg && asg.subject) || "";
    const dueIso = ($("a-deadline") && $("a-deadline").value)
      ? deadlineFromLocalInput($("a-deadline").value)
      : asgDeadlineIso(asg);
    return { title, formId, subj, dueIso };
  }

  function whatsAppGapLabel(ms) {
    const totalMin = Math.floor(Math.abs(ms) / 60000);
    const day = Math.floor(totalMin / 1440);
    const hourInDay = Math.floor(totalMin / 60) % 24;
    const hour = Math.floor(totalMin / 60);
    const min = totalMin % 60;
    if (day > 0) return day + t("日 ", "d ") + hourInDay + t("小時", "h");
    if (hour > 0) return hour + t("小時 ", "h ") + min + t("分", "min");
    if (min > 0) return min + t("分", "min");
    return t("不足 1 分", "less than 1 min");
  }

  function liveAsgSourceLine(asg) {
    const mcOn = $("a-mc") ? !!$("a-mc").checked : asgHasMc(asg);
    const wrOn = $("a-written") ? !!$("a-written").checked : asgHasWritten(asg);
    const mcSrc = String(($("a-mc-src") && $("a-mc-src").value) || (asg && asg.mcSource) || "").trim();
    const wrSrc = String(($("a-wsrc") && $("a-wsrc").value) || (asg && asg.writtenSource) || "").trim();
    const bits = [];
    if (mcOn && mcSrc) bits.push(t("選擇題 ", "MC ") + mcSrc);
    if (wrOn && wrSrc) bits.push(t("長題 ", "Written ") + wrSrc);
    return bits.join(" · ");
  }

  function asgWhatsAppText(asg, kind) {
    const b = liveAsgRemindBits(asg);
    const when = formatDeadlineWhen(b.dueIso);
    const meta = [formLabel(b.formId), subjectLabel(b.subj)].filter(Boolean).join(" · ");
    const school = (state && state.schoolName) || "HTMS";
    const source = liveAsgSourceLine(asg);
    const dueMs = b.dueIso ? Date.parse(b.dueIso) : NaN;
    const gapMs = Number.isFinite(dueMs) ? dueMs - Date.now() : NaN;
    let head = t("交卷提示", "Submission reminder");
    let body = t("請在作業角交卷。", "Please submit on Assignment Corner.");
    if (kind === "due") {
      head = t("現已到期", "Deadline now");
      body = t("現在交會標為遲交，老師可能扣分或不批改。請盡快在作業角交卷。", "Submissions are now late. The teacher may deduct marks or not mark this work. Please submit on Assignment Corner.");
    } else if (Number.isFinite(gapMs)) {
      const gap = whatsAppGapLabel(gapMs);
      if (gapMs >= 0) {
        head = t("即將到期（尚餘 " + gap + "）", "Due in " + gap);
        body = t("尚餘 " + gap + "，請盡快在作業角交卷。", gap + " left. Please submit on Assignment Corner.");
      } else {
        head = t("已過截止（已過 " + gap + "）", "Overdue by " + gap);
        body = t(
          "已過截止 " + gap + "。現在交會標為遲交，老師可能扣分或不批改。請盡快在作業角交卷。",
          "Overdue by " + gap + ". Submissions are now late. The teacher may deduct marks or not mark this work. Please submit on Assignment Corner."
        );
      }
    }
    const lines = [
      "【" + t("作業角", "Assignment Corner") + "】" + head,
      school + (meta ? " · " + meta : ""),
      t("功課：", "Assignment: ") + b.title
    ];
    if (source) lines.push(t("題目來源：", "Sources: ") + source);
    lines.push(when ? t("截止日期：", "Deadline: ") + when : t("未設定截止日期。", "No deadline set."));
    lines.push(body, assignmentCornerHref());
    return lines.join("\n");
  }

  function openWhatsAppText(text) {
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
  }

  function copyRemindText(text) {
    const done = () => status(t("已複製提示，可貼去 WhatsApp 班群。", "Reminder copied. Paste it in the class WhatsApp group."));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) {}
        ta.remove();
        done();
      });
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    ta.remove();
    done();
  }

  function bindAsgWhatsApp(asg) {
    const send = (kind) => () => openWhatsAppText(asgWhatsAppText(asg, kind));
    const copy = (kind) => () => copyRemindText(asgWhatsAppText(asg, kind));
    if ($("a-wa-soon")) $("a-wa-soon").onclick = send("soon");
    if ($("a-wa-due")) $("a-wa-due").onclick = send("due");
    if ($("a-wa-copy-soon")) $("a-wa-copy-soon").onclick = copy("soon");
    if ($("a-wa-copy-due")) $("a-wa-copy-due").onclick = copy("due");
  }

  const WRITTEN_ITEM_MAX = 20;

  function clampWrittenCount(raw, fallback) {
    const n = Math.round(Number(raw));
    const fb = Math.round(Number(fallback));
    const base = Number.isFinite(n) ? n : (Number.isFinite(fb) ? fb : 1);
    return Math.max(1, Math.min(WRITTEN_ITEM_MAX, base || 1));
  }

  function cleanQuestionNo(raw, fallback) {
    let s = String(raw == null ? "" : raw).trim().replace(/^[Qq]/, "").trim().slice(0, 6);
    if (!s) s = String(fallback || "1");
    return s.slice(0, 6);
  }

  function cleanPartLabel(raw) {
    return String(raw == null ? "" : raw).trim().replace(/^[.．]/, "").slice(0, 4);
  }

  function writtenPartsOf(asg) {
    const raw = asg && Array.isArray(asg.writtenParts) ? asg.writtenParts : [];
    const out = [];
    for (let i = 0; i < raw.length && out.length < WRITTEN_ITEM_MAX; i++) {
      const row = raw[i];
      if (!row || typeof row !== "object") continue;
      const marks = Number(row.marks);
      const m = Number.isFinite(marks) && marks >= 0 ? Math.min(100, Math.round(marks * 10) / 10) : 0;
      const sub = cleanPartLabel(row.sub);
      const qRaw = String(row.q == null ? "" : row.q).trim().replace(/^[Qq]/, "").trim().slice(0, 6);
      if (!qRaw && !sub && !m) continue;
      out.push({ q: qRaw || String(out.length + 1), sub, marks: m });
    }
    return out;
  }

  function writtenSchemeParts(asg) {
    return writtenPartsOf(asg).filter((p) => Number(p.marks) > 0);
  }

  function writtenSchemeActive(asg) {
    return writtenSchemeParts(asg).length > 0;
  }

  function writtenPartLabel(part) {
    return "Q" + String(part && part.q || "").trim() + String(part && part.sub || "").trim();
  }

  function writtenSchemeLegendText(asg) {
    const parts = writtenSchemeParts(asg);
    if (!parts.length) return "";
    return parts.map((p) => writtenPartLabel(p) + " " + fmtMark(p.marks)).join(t("、", ", "));
  }

  function writtenSchemeLegendHtml(asg) {
    const text = writtenSchemeLegendText(asg);
    if (!text) return "";
    return '<p class="hint wscheme-legend">' + t("長題佔分：", "Written mark scheme: ") + escapeHtml(text) +
      t("。下表只填一個總分。", ". The table still takes one total.") + "</p>";
  }

  function writtenItemMaxes(asg) {
    const parts = writtenPartsOf(asg);
    if (parts.some((p) => p.marks > 0)) return parts.map((p) => p.marks);
    const n = clampWrittenCount(asg && asg.writtenN, 1);
    const each = Number(asg && asg.writtenEach);
    const fb = Number.isFinite(each) && each > 0 ? each : 0;
    const custom = (asg && Array.isArray(asg.writtenMarks)) ? asg.writtenMarks : [];
    const out = [];
    for (let i = 0; i < n; i++) {
      const v = Number(custom[i]);
      out.push(Number.isFinite(v) && v >= 0 ? v : fb);
    }
    return out;
  }

  function writtenMaxOf(asg) {
    const sum = writtenItemMaxes(asg).reduce((p, n) => p + n, 0);
    if (sum > 0) return Math.min(100, sum);
    const v = Number(asg && asg.writtenMax);
    return Number.isFinite(v) && v > 0 ? Math.min(100, v) : 100;
  }

  function applyAssignmentWrittenMax(asg, raw) {
    const next = Math.max(1, Math.min(100, Number(raw) || 0));
    if (!asg || !(next > 0)) return false;
    const prev = writtenMaxOf(asg);
    asg.writtenMax = next;
    const itemSum = writtenItemMaxes(asg).reduce((p, n) => p + n, 0);
    if (itemSum > 0 && itemSum !== next) {
      asg.writtenEach = 0;
      asg.writtenMarks = [];
      asg.writtenParts = [];
    }
    return writtenMaxOf(asg) !== prev;
  }

  async function persistScanWrittenMax(asg) {
    if (!asg || !asg._scanMaxDirty) return;
    delete asg._scanMaxDirty;
    asg.updatedAt = new Date().toISOString();
    saveState(state);
    if (isLocalUiPreview()) return;
    await pushRemote("upsertAssignment", { assignment: asg });
  }

  function mcMaxOf(asg) {
    if (!asgHasMc(asg)) return 0;
    return mcMarkList(asg).reduce((p, n) => p + n, 0);
  }

  function asgTotalMax(asg) {
    return mcMaxOf(asg) + (asgHasWritten(asg) ? writtenMaxOf(asg) : 0);
  }

  function asgAnswersPublished(a) {
    return !!(a && a.answersPublished);
  }

  function studentLastMcScript(assignment) {
    if (!assignment || !accountStno()) return null;
    return countedMcOf(assignment, accountStno());
  }

  function studentHasMcSubmit(asg) {
    if (!asg || !accountStno()) return false;
    if (asg.mcSubmitted) return true;
    if (studentLastMcScript(asg)) return true;
    const stno = String(accountStno());
    return (state.files || []).some((f) =>
      f && f.assignmentId === asg.id && String(f.stno) === stno && fileKindOf(f) === "mc"
    );
  }

  function studentHasWrittenSubmit(asg) {
    if (!asg || !accountStno()) return false;
    if (asg.writtenSubmitted) return true;
    const stno = String(accountStno());
    if (latestWritten(asg.id, stno)) return true;
    if ((state.pdfSubmissions || []).some((s) => s && s.assignmentId === asg.id && String(s.stno) === stno)) return true;
    return (state.files || []).some((f) =>
      f && f.assignmentId === asg.id && String(f.stno) === stno && fileKindOf(f) === "written"
    );
  }

  function studentPendingMiss(asg) {
    const miss = [];
    if (asgHasMc(asg) && !studentHasMcSubmit(asg)) miss.push("mc");
    if (asgHasWritten(asg) && !studentHasWrittenSubmit(asg)) miss.push("wr");
    return miss;
  }

  function pendingMissText(miss) {
    if (miss.indexOf("mc") >= 0 && miss.indexOf("wr") >= 0) {
      return t("未交選擇題及作答紙", "MC and written sheet not submitted");
    }
    if (miss.indexOf("mc") >= 0) return t("未交選擇題", "MC not submitted");
    if (miss.indexOf("wr") >= 0) return t("未交作答紙", "Written sheet not submitted");
    return t("尚未繳交", "Not yet submitted");
  }

  function studentPendingAssignments() {
    return studentAssignmentList(false).filter((a) => {
      if (asgReturnedToStudent(a, accountStno())) return false;
      return studentPendingMiss(a).length > 0;
    }).slice().sort((a, b) => {
      const da = asgDeadlineIso(a);
      const db = asgDeadlineIso(b);
      if (da && db) return Date.parse(da) - Date.parse(db);
      if (da) return -1;
      if (db) return 1;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });
  }

  function studentCanSeePublishedResults(assignment) {
    return !!(asgAnswersPublished(assignment) && studentLastMcScript(assignment));
  }

  function asgScriptsReturned(a) {
    return !!(a && a.scriptsReturned);
  }

  function asgReturnedStnos(a) {
    return Array.isArray(a && a.returnedStnos) ? a.returnedStnos.map(String).filter(Boolean) : [];
  }

  function asgReturnedStnoListed(a, stno) {
    const want = String(stno || "");
    return !!want && asgReturnedStnos(a).some((s) => String(s) === want);
  }

  function asgReturnedToStudent(a, stno) {
    if (asgScriptsReturned(a)) return true;
    return asgReturnedStnoListed(a, stno);
  }

  function correctedStnosOf(asg) {
    return Array.isArray(asg && asg.correctedStnos) ? asg.correctedStnos.map(String).filter(Boolean) : [];
  }

  function studentCorrected(asg, stno) {
    const want = String(stno || "");
    return !!want && correctedStnosOf(asg).some((s) => s === want);
  }

  function nextCorrectedStnos(asg, stno, done) {
    const prev = correctedStnosOf(asg);
    const want = String(stno || "");
    if (!want) return prev;
    if (done) return prev.indexOf(want) >= 0 ? prev : prev.concat([want]);
    return prev.filter((s) => s !== want);
  }

  function studentCorrectionPending(asg) {
    if (!asg || getRole() !== "student") return false;
    if (!asgReturnedToStudent(asg, accountStno())) return false;
    if (Array.isArray(asg.correctedStnos)) return !studentCorrected(asg, accountStno());
    return asg.correctionPending === true;
  }

  function correctionCellHtml(asg, stno) {
    const on = studentCorrected(asg, stno);
    return '<td class="corr-cell"><label class="chk corr-chk"><input type="checkbox" class="corr-flag" data-stno="' +
      escapeHtml(stno) + '"' + (on ? " checked" : "") + "> " + t("已改正", "Corrected") + "</label></td>";
  }

  function studentReturnStatusHtml(asg, stno) {
    const bits = [];
    if (asgHasMc(asg)) {
      bits.push(asgAnswersPublished(asg) ? t("MC 已發佈", "MC published") : t("MC 未發佈", "MC not published"));
    }
    if (asgHasWritten(asg)) {
      bits.push(asgReturnedToStudent(asg, stno) ? t("長題已發還", "Written returned") : t("長題未發還", "Written not returned"));
    }
    if (!bits.length) {
      bits.push(asgReturnedToStudent(asg, stno) ? t("已發還", "Returned") : t("未發還", "Not returned"));
    }
    return bits.join(" · ");
  }

  function studentReturnActionHtml(asg, stno) {
    const who = String(stno || "");
    if (asgScriptsReturned(asg)) {
      return '<button type="button" class="btn btn-row-return" disabled title="' +
        escapeHtml(t("全班已發還。請用上方「收回已改卷」。", "Class already returned. Use Recall marked scripts above.")) +
        '">' + t("已發還", "Returned") + "</button>";
    }
    if (asgReturnedStnoListed(asg, who)) {
      return '<button type="button" class="btn btn-row-return" data-recall-stno="' + escapeHtml(who) + '">' +
        t("收回答案", "Recall answers") + "</button>";
    }
    return '<button type="button" class="btn btn-row-return" data-return-stno="' + escapeHtml(who) + '" title="' +
      escapeHtml(t("只發還給此生：全班答案卷（如有）及該生已批改卷的全部頁。", "Return only to this student: the class answer script (if any) and all pages of their marked script.")) +
      '">' + t("派發答案", "Send answers") + "</button>";
  }

  function teacherKey(raw) {
    const u = String(raw || "").trim().toLowerCase();
    if (u === "chunsansamwong" || u === "sam") return "sam";
    return u;
  }

  function teacherAccount() {
    const me = getSession();
    return teacherKey((me && (me.account || me.stno)) || "");
  }

  function canManageStudents() {
    return teacherAccount() === teacherKey(TEACHER_USER);
  }

  function canEditStudentNames() {
    return canManageStudents() || teacherAccount() === "irene";
  }

  function canManageTeachers() {
    return canManageStudents();
  }

  function teacherMayTeachPair(form, subject) {
    if (canManageTeachers()) return true;
    const slots = normalizeTeachingSlots(myTeacherScope.slots);
    if (!slots.length) return true;
    const f = normalizeForm(form);
    const id = normalizeSubjectId(subject);
    if (!f || !id) return false;
    return slots.some((s) => s.form === f && s.subject === id);
  }

  function teacherAllowedForms() {
    if (canManageTeachers()) return FORMS.slice();
    const slots = normalizeTeachingSlots(myTeacherScope.slots);
    if (!slots.length) return FORMS.slice();
    return FORMS.filter((f) => slots.some((s) => s.form === f.id));
  }

  function teacherAllowedSubjects(form) {
    const list = subjectsForForm(form);
    if (canManageTeachers()) return list;
    const slots = normalizeTeachingSlots(myTeacherScope.slots);
    if (!slots.length) return list;
    const f = normalizeForm(form);
    const ids = (f ? slots.filter((s) => s.form === f) : slots).map((s) => s.subject);
    return list.filter((s) => ids.indexOf(s.id) >= 0);
  }

  function assignmentOwner(a) {
    return teacherKey((a && a.createdBy) || TEACHER_USER);
  }

  function ownsAssignment(a) {
    return !!a && assignmentOwner(a) === teacherAccount();
  }

  function canDeleteAssignment(a) {
    return ownsAssignment(a);
  }

  function rejectForeignAssignment(asg) {
    if (ownsAssignment(asg)) return false;
    status(t("只能改自己建立的作業。", "You can only change assignments you created."), true);
    return true;
  }

  function fmtMark(n) {
    if (n == null || Number.isNaN(Number(n))) return "—";
    const r = Math.round(Number(n) * 10) / 10;
    return Math.abs(r - Math.round(r)) < 1e-6 ? String(Math.round(r)) : r.toFixed(1);
  }

  function gradeAnswers(answers, key, markList) {
    const list = Array.isArray(answers) ? answers : [];
    if (!key || !key.length) return { score: null, max: list.length, marks: list.map(() => null) };
    const n = Math.max(list.length, key.length);
    const marks = [];
    let score = 0;
    let max = 0;
    for (let i = 0; i < n; i++) {
      const k = String(key[i] || "").toUpperCase();
      const a = list[i];
      const pts = markPts(markList, i);
      if (!k || k === "-" || k === ".") {
        marks.push(null);
        continue;
      }
      max += pts;
      const ok = a === k;
      marks.push(ok);
      if (ok) score += pts;
    }
    return { score, max, marks };
  }

  function upsertWritten(state, rec) {
    if (!state.writtenScores) state.writtenScores = [];
    const i = state.writtenScores.findIndex((s) => s.id && s.id === rec.id);
    if (i >= 0) state.writtenScores[i] = rec;
    else state.writtenScores.push(rec);
  }

  function latestWritten(assignmentId, stno) {
    const list = (state.writtenScores || []).filter((s) => s.assignmentId === assignmentId && (!stno || s.stno === stno));
    if (stno) {
      let best = null;
      list.forEach((s) => {
        if (!best || (s.at || "") >= (best.at || "")) best = s;
      });
      return best;
    }
    const map = new Map();
    list.forEach((s) => {
      const prev = map.get(s.stno);
      if (!prev || (s.at || "") >= (prev.at || "")) map.set(s.stno, s);
    });
    return [...map.values()];
  }

  function upsertMc(state, sub) {
    const i = state.mcSubmissions.findIndex((s) => s.id && s.id === sub.id);
    if (i >= 0) state.mcSubmissions[i] = sub;
    else state.mcSubmissions.push(sub);
  }

  function upsertPdf(state, sub) {
    const i = state.pdfSubmissions.findIndex((s) => s.id && s.id === sub.id);
    if (i >= 0) state.pdfSubmissions[i] = sub;
    else state.pdfSubmissions.push(sub);
  }

  function latestByStudent(list, assignmentId, needAnswers) {
    const map = new Map();
    (list || []).forEach((s) => {
      if (s.assignmentId !== assignmentId) return;
      if (needAnswers && !Array.isArray(s.answers)) return;
      const prev = map.get(s.stno);
      if (!prev || (s.at || "") >= (prev.at || "")) map.set(s.stno, s);
    });
    return [...map.values()];
  }

  function historyByStudent(list, assignmentId, stno, needAnswers) {
    return (list || []).filter((s) => {
      if (s.assignmentId !== assignmentId || s.stno !== stno) return false;
      if (needAnswers && !Array.isArray(s.answers)) return false;
      return true;
    }).slice().sort((a, b) => (a.at || "").localeCompare(b.at || ""));
  }

  function countedTriesMap(asg) {
    const raw = asg && asg.countedTries;
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function countedMcId(asg, stno) {
    const map = countedTriesMap(asg);
    const raw = String(stno || "");
    const norm = normalizeStno(stno) || raw;
    const fromMap = map[norm] || map[raw] || "";
    if (fromMap) return String(fromMap);
    if (asg && asg.countedTryId && raw && raw === String(accountStno() || "")) return String(asg.countedTryId);
    return "";
  }

  function countedMcLocked(asg, stno) {
    return !!countedMcId(asg, stno);
  }

  function countedMcOf(asg, stno) {
    if (!asg || !stno || !asgHasMc(asg)) return null;
    const tries = historyByStudent(state.mcSubmissions, asg.id, stno, true);
    if (!tries.length) return null;
    const want = countedMcId(asg, stno);
    if (want) {
      const hit = tries.find((s) => s && s.id === want);
      if (hit) return hit;
    }
    const groups = groupMcTries(asg, stno);
    if (groups.length) return pickBestMcSub(groups[groups.length - 1]._members || [groups[groups.length - 1]], asg);
    return tries[tries.length - 1];
  }

  function countedMcRows(asg) {
    if (!asg || !asgHasMc(asg)) return [];
    return latestByStudent(state.mcSubmissions, asg.id, true).map((s) => countedMcOf(asg, s.stno) || s);
  }

  function fileTimeMs(iso) {
    const n = Date.parse(iso || "");
    return Number.isFinite(n) ? n : 0;
  }

  function mcAnswerFill(sub) {
    return (Array.isArray(sub && sub.answers) ? sub.answers : []).filter((a) => a && a !== "-").length;
  }

  function pickBestMcSub(list, asg) {
    const rows = (list || []).filter(Boolean);
    if (!rows.length) return null;
    return rows.slice().sort((a, b) => {
      const fa = mcAnswerFill(a);
      const fb = mcAnswerFill(b);
      if (fa !== fb) return fb - fa;
      const ga = asg ? gradeAnswers(a.answers, asg.key, mcMarkList(asg)).score : Number(a.score);
      const gb = asg ? gradeAnswers(b.answers, asg.key, mcMarkList(asg)).score : Number(b.score);
      const na = Number.isFinite(ga) ? ga : -1;
      const nb = Number.isFinite(gb) ? gb : -1;
      if (na !== nb) return nb - na;
      return String(b.at || "").localeCompare(String(a.at || ""));
    })[0];
  }

  function tryMemberIds(tr) {
    if (tr && Array.isArray(tr._members) && tr._members.length) return tr._members.map((m) => m && m.id).filter(Boolean);
    return tr && tr.id ? [tr.id] : [];
  }

  function mcUploadKey(sub, files) {
    if (sub && sub.batchId) return "b:" + String(sub.batchId);
    const ids = [sub && sub.id, sub && sub.fileId].concat(Array.isArray(sub && sub.fileIds) ? sub.fileIds : []);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!id) continue;
      const f = (files || []).find((x) => x && x.id === id);
      if (f && f.batchId) return "b:" + String(f.batchId);
    }
    return "";
  }

  function canClusterMcTries(a, b) {
    if (!a || !b) return false;
    if (a.source === "web" || b.source === "web") return false;
    if (String(a.source || "") !== String(b.source || "")) return false;
    return Math.abs(fileTimeMs(a.at) - fileTimeMs(b.at)) <= 120000;
  }

  function groupMcTries(asg, stno) {
    if (!asgHasMc(asg)) return [];
    const tries = historyByStudent(state.mcSubmissions, asg && asg.id, stno, true);
    if (!tries.length) return [];
    const files = studentScriptRecs(asg && asg.id, stno);
    const byKey = new Map();
    const leftover = [];
    tries.forEach((tr) => {
      const key = mcUploadKey(tr, files);
      if (!key) {
        leftover.push(tr);
        return;
      }
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(tr);
    });
    leftover.sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
    let cluster = [];
    leftover.forEach((tr) => {
      if (!cluster.length || !canClusterMcTries(cluster[cluster.length - 1], tr)) {
        if (cluster.length) byKey.set("c:" + cluster[0].id, cluster);
        cluster = [tr];
        return;
      }
      cluster.push(tr);
    });
    if (cluster.length) byKey.set("c:" + cluster[0].id, cluster);
    return [...byKey.values()].map((members) => {
      const sorted = members.slice().sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
      const rep = pickBestMcSub(sorted, asg) || sorted[sorted.length - 1];
      return Object.assign({}, rep, { _members: sorted });
    }).sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
  }

  function assignFilesToTryGroups(assignmentId, stno, groups) {
    const map = new Map();
    (groups || []).forEach((g) => map.set(g.id, []));
    const recs = studentScriptRecs(assignmentId, stno).filter((r) => fileKindOf(r) !== "written").map((r) => {
      if (!Array.isArray(r.answers)) return r;
      const via = (r.fileId && (state.files || []).find((f) => f && sameRecId(f.id, r.fileId)))
        || (state.files || []).find((f) => (
          f && f.assignmentId === r.assignmentId && String(f.stno) === String(r.stno) &&
          normUploadName(f.fileName) && normUploadName(f.fileName) === normUploadName(r.fileName)
        ));
      return via || (lookupFileHref(r) || cloudFileHref(fileHref(r)) ? r : null);
    }).filter(Boolean);
    const claimed = new Set();
    const groupBatch = (g) => {
      const keys = new Set();
      (g._members || [g]).forEach((m) => {
        if (m && m.batchId) keys.add(String(m.batchId));
        const via = recs.find((f) => f && (sameRecId(f.id, m.id) || sameRecId(f.id, m.fileId) || (Array.isArray(m.fileIds) && m.fileIds.some((id) => sameRecId(f.id, id)))));
        if (via && via.batchId) keys.add(String(via.batchId));
      });
      return keys;
    };
    recs.forEach((f) => {
      const g = (groups || []).find((row) => {
        const members = row._members || [row];
        if (members.some((m) => m && (sameRecId(m.id, f.id) || sameRecId(m.fileId, f.id) || (Array.isArray(m.fileIds) && m.fileIds.some((id) => sameRecId(id, f.id)))))) return true;
        return !!(f.batchId && groupBatch(row).has(String(f.batchId)));
      });
      if (!g) return;
      map.get(g.id).push(f);
      claimed.add(f.id);
    });
    recs.forEach((f) => {
      if (claimed.has(f.id)) return;
      let best = null;
      let bestDt = Infinity;
      (groups || []).forEach((g) => {
        if (g.source === "web") return;
        const dt = Math.abs(fileTimeMs(f.at) - fileTimeMs(g.at));
        if (dt < bestDt && dt <= 180000) {
          bestDt = dt;
          best = g;
        }
      });
      if (!best) return;
      map.get(best.id).push(f);
      claimed.add(f.id);
    });
    return map;
  }

  function filesLinkedToMcTry(assignmentId, stno, sub) {
    if (!sub) return [];
    const asg = (state.assignments || []).find((a) => a && a.id === assignmentId) || { id: assignmentId };
    const groups = groupMcTries(asg, stno);
    const map = assignFilesToTryGroups(assignmentId, stno, groups);
    const g = groups.find((row) => row.id === sub.id || tryMemberIds(row).indexOf(sub.id) >= 0);
    return g ? (map.get(g.id) || []) : [];
  }

  function mergeRecsForStudent(assignment, stno, tryId) {
    const all = markableScriptRecs(assignment && assignment.id, stno);
    if (!all.length) return [];
    const written = all.filter((r) => fileKindOf(r) === "written");
    const groups = groupMcTries(assignment, stno);
    const map = assignFilesToTryGroups(assignment && assignment.id, stno, groups);
    const g = tryId
      ? groups.find((row) => row.id === tryId || tryMemberIds(row).indexOf(tryId) >= 0)
      : groups.find((row) => {
        const counted = countedMcOf(assignment, stno);
        return counted && (row.id === counted.id || tryMemberIds(row).indexOf(counted.id) >= 0);
      });
    const linked = g ? (map.get(g.id) || []) : [];
    if (linked.length) {
      const seen = new Set(linked.map((r) => r.id));
      return linked.concat(written.filter((r) => !seen.has(r.id)));
    }
    return tryId ? [] : all;
  }

  function formatAt(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  /* ---------- sheet DOM ---------- */

  function el(tag, cls, styles) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (styles) Object.keys(styles).forEach((k) => { n.style[k] = styles[k]; });
    return n;
  }

  function addBubble(root, cx, cy, r, extraClass) {
    const b = el("div", "mc-bubble" + (extraClass ? " " + extraClass : ""), {
      left: (cx - r) + "mm",
      top: (cy - r) + "mm",
      width: (2 * r) + "mm",
      height: (2 * r) + "mm"
    });
    root.appendChild(b);
    return b;
  }

  function makeLabelSvg() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "mc-labsvg");
    svg.setAttribute("viewBox", "0 0 210 297");
    svg.setAttribute("width", "210mm");
    svg.setAttribute("height", "297mm");
    svg.setAttribute("aria-hidden", "true");
    return svg;
  }

  function svgCap(svg, xMm, yMm, text, sizeMm) {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", String(xMm));
    t.setAttribute("y", String(yMm));
    t.setAttribute("data-cx", String(xMm));
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("font-size", String(sizeMm));
    t.setAttribute("font-weight", "700");
    t.setAttribute("font-family", "Arial, Helvetica, sans-serif");
    t.setAttribute("fill", "#000");
    t.textContent = text;
    svg.appendChild(t);
    return t;
  }

  function recenterInk(svg) {
    svg.querySelectorAll("text").forEach((t) => {
      const target = Number(t.getAttribute("data-cx"));
      if (!isFinite(target)) return;
      try {
        const bb = t.getBBox();
        if (!bb.width) return;
        const inkCx = bb.x + bb.width / 2;
        t.setAttribute("x", String(Number(t.getAttribute("x")) + (target - inkCx)));
      } catch (err) {}
    });
  }

  function addWriteLines(root, cls, topMm, botMm, pitch) {
    const wrap = el("div", cls, {
      top: topMm + "mm",
      bottom: (L.pageH - botMm) + "mm"
    });
    const count = Math.max(0, Math.floor((botMm - topMm) / pitch));
    for (let i = 0; i < count; i++) wrap.appendChild(el("div", "mc-rule"));
    root.appendChild(wrap);
    return wrap;
  }

  function placeSheet(parent, sheet) {
    parent.appendChild(sheet);
    const svg = sheet.querySelector(".mc-labsvg");
    if (svg) recenterInk(svg);
    return sheet;
  }

  function renderSheet(spec) {
    const root = el("div", "mc-sheet");
    L.fid.forEach((p) => {
      root.appendChild(el("div", "mc-fid", {
        left: p.x + "mm",
        top: p.y + "mm",
        width: L.fidSize + "mm",
        height: L.fidSize + "mm"
      }));
    });
    root.appendChild(el("div", "mc-fid mc-ori", {
      left: L.ori.x + "mm",
      top: L.ori.y + "mm",
      width: L.ori.w + "mm",
      height: L.ori.h + "mm"
    }));

    const kind = spec.kind === "written" ? "written" : "mc";
    sheetKind = kind;
    if (kind === "written") root.classList.add("written");
    const fillBits = kind === "mc" ? [1, 0, 1] : [1, 1, 0];
    for (let i = 0; i < 3; i++) {
      const box = el("div", "mc-bit" + (fillBits[i] ? " filled" : ""), {
        left: (L.bits.x0 + i * L.bits.pitch) + "mm",
        top: L.bits.y + "mm",
        width: L.bits.size + "mm",
        height: L.bits.size + "mm"
      });
      root.appendChild(box);
    }

    const school = spec.schoolName || "HTMS";
    const title = String(spec.title || "").trim();
    const n = Math.max(1, Math.min(60, spec.n || 40));

    const head = el("div", "mc-head", {
      left: L.head.x + "mm",
      width: (kind === "mc" ? MC_HEAD_W : L.head.w) + "mm",
      overflow: "hidden"
    });
    head.innerHTML =
      '<div class="mc-school"><span class="mc-school-name"></span></div>' +
      '<div class="mc-sub"></div>' +
      '<div class="mc-name-row"><span class="mc-k"></span><span class="mc-name-line"></span><span class="mc-k"></span><span class="mc-date-line"></span></div>' +
      '<div class="mc-hint"></div>';
    head.querySelector(".mc-school-name").textContent = school;
    if (title) {
      const asg = el("span", "mc-school-asg");
      asg.textContent = title;
      head.querySelector(".mc-school").appendChild(asg);
    }
    head.querySelector(".mc-sub").textContent = sheetSubjectName(spec);
    const keys = head.querySelectorAll(".mc-k");
    keys[0].textContent = sl(spec, "姓名", "Name");
    keys[1].textContent = sl(spec, "日期", "Date");
    head.querySelector(".mc-hint").textContent = kind === "mc"
      ? sl(spec,
        "請用深色筆將圓圈完全填滿，勿打剔。功課／UT：H=功課、U=統測，後兩格編號（功課 3 → H03）。",
        "Fill each bubble completely in dark ink. Do not tick. H = homework, U = uniform test; last two digits are the number (HW 3 → H03).")
      : sl(spec,
        "請用深色筆將學號與功課／UT 圓圈填滿，然後在橫線上作答。功課 3 → H03。右側評分欄僅老師改卷後填總分（0–100）。",
        "Fill class no. and HW/UT bubbles in dark ink, then write on the lines. HW 3 → H03. The marks column on the right is for the teacher to fill the total (0–100).");
    root.appendChild(head);

    const hwLab = el("div", "mc-hwlab", {
      left: (hwCenter(0, 0).x - 8.6) + "mm",
      width: (hwCenter(2, 0).x - hwCenter(0, 0).x + 12.8) + "mm"
    });
    hwLab.textContent = sl(spec, "功課 / UT 編號", "HW / UT no.");
    root.appendChild(hwLab);
    const idLab = el("div", "mc-idlab", {
      left: (idCenter(0, 0).x - 6.2) + "mm",
      width: (idCenter(3, 0).x - idCenter(0, 0).x + 11.4) + "mm"
    });
    idLab.appendChild(document.createTextNode(sl(spec, "班別 / 學號", "Class no.")));
    const idEx = el("span", "mc-idex");
    idEx.textContent = "4A01 → 4101";
    idLab.appendChild(idEx);
    root.appendChild(idLab);
    const labsvg = makeLabelSvg();
    root.appendChild(labsvg);
    const colCapY = L.id.y0 - L.id.r - 3.15;
    const hwCaps = ["H/U", sl(spec, "十", "10"), sl(spec, "個", "1")];
    for (let d = 0; d < 3; d++) {
      svgCap(labsvg, hwCenter(d, 0).x, colCapY, hwCaps[d], 1.85);
    }
    for (let d = 0; d < 4; d++) {
      svgCap(labsvg, idCenter(d, 0).x, colCapY, "D" + (d + 1), 1.9);
    }
    ["H", "U"].forEach((ch, v) => {
      const cy = hwCenter(0, v).y;
      const lab = el("div", "mc-idv mc-hwkind", {
        left: (hwCenter(0, v).x - 8.6) + "mm",
        top: (cy - 1.15) + "mm"
      });
      lab.textContent = ch;
      root.appendChild(lab);
      addBubble(root, hwCenter(0, v).x, cy, L.hw.r);
    });
    for (let v = 0; v < 10; v++) {
      const cy = hwCenter(1, v).y;
      const lab = el("div", "mc-idv", {
        left: (hwCenter(1, v).x - 5.6) + "mm",
        top: (cy - 1.15) + "mm"
      });
      lab.textContent = String(v);
      root.appendChild(lab);
      addBubble(root, hwCenter(1, v).x, cy, L.hw.r);
      addBubble(root, hwCenter(2, v).x, cy, L.hw.r);
    }
    for (let v = 0; v < 10; v++) {
      const cy = idCenter(0, v).y;
      const lab = el("div", "mc-idv", {
        left: (idCenter(0, v).x - 6.2) + "mm",
        top: (cy - 1.15) + "mm"
      });
      lab.textContent = String(v);
      root.appendChild(lab);
      for (let d = 0; d < 4; d++) {
        const c = idCenter(d, v);
        const pre = String(spec.prefillStno || "");
        addBubble(root, c.x, c.y, L.id.r, pre.length === 4 && pre[d] === String(v) ? "filled" : "");
      }
    }

    if (kind === "mc") {
      for (let k = 0; k < n; k++) {
        const p = qPos(k);
        const num = el("div", "mc-qnum", {
          left: (p.xNum - 2) + "mm",
          top: (p.cy - 1.8) + "mm"
        });
        num.textContent = String(k + 1);
        root.appendChild(num);
        const tmark = el("div", "mc-fid mc-time", {
          left: L.time.x + "mm",
          top: (p.cy - L.time.h / 2) + "mm",
          width: L.time.w + "mm",
          height: L.time.h + "mm"
        });
        if (p.col === 0) root.appendChild(tmark);
        for (let o = 0; o < 4; o++) {
          const c = optCenter(k, o);
          addBubble(root, c.x, c.y, L.q.r);
          svgCap(labsvg, c.x, c.y - L.q.r - 2.45, OPTS[o], 2.25);
        }
      }
    } else {
      const page = spec.page || 1;
      const total = Math.max(1, Math.min(WR_PAGES_MAX, spec.writtenPages || WR_PAGES_MAX));
      const linePitch = WR_LINE_PITCH_MM;
      const lineBot = L.pageH - 14;
      const bandBot = Math.max(
        L.id.y0 + 9 * L.id.rowPitch + L.id.r,
        page === 1 ? scoreCenter(2, 9).y + L.mark.r : 0
      ) + 2.4;
      if (page === 1) {
        const wqLab = el("div", "mc-wqlab");
        wqLab.textContent = sl(spec, "評分欄 0–100（僅老師填）", "Marks 0–100 (teacher only)");
        root.appendChild(wqLab);
        for (let v = 0; v < 10; v++) {
          const cy = scoreCenter(0, v).y;
          const lab = el("div", "mc-idv", {
            left: (L.mark.x0 - 6.2) + "mm",
            top: (cy - 1.15) + "mm"
          });
          lab.textContent = String(v);
          root.appendChild(lab);
        }
        const totLabs = sl(spec, ["百", "十", "個"], ["100", "10", "1"]);
        const totMax = [1, 9, 9];
        for (let place = 0; place < 3; place++) {
          svgCap(labsvg, scoreCenter(place, 0).x, colCapY, totLabs[place], 1.8);
          for (let v = 0; v <= totMax[place]; v++) {
            const c = scoreCenter(place, v);
            addBubble(root, c.x, c.y, L.mark.r);
          }
        }
      }
      const sheetParts = (kind === "written" && page === 1) ? writtenSchemeParts({ writtenParts: spec.writtenParts }) : [];
      let lineTop = bandBot;
      if (sheetParts.length) {
        const bits = sheetParts.map((p) => writtenPartLabel(p) + " " + fmtMark(p.marks));
        const sum = sheetParts.reduce((p, row) => p + Number(row.marks || 0), 0);
        const lab = el("div", "mc-wscheme", { top: bandBot + "mm" });
        lab.textContent = sl(spec, "佔分 ", "Marks ") + bits.join(" · ") + sl(spec, "　滿分 ", "   Full ") + fmtMark(sum);
        root.appendChild(lab);
        lineTop = bandBot + (bits.join(" · ").length > 90 ? 11 : 6.8);
      }
      addWriteLines(root, "mc-lines mc-lines-full", lineTop, lineBot, linePitch);
      const foot = el("div", "mc-write-foot");
      foot.textContent = "P." + page + " / " + total +
        (page < total ? sl(spec, "  ·  不夠空位可續下頁", "  ·  Continue overleaf") : "");
      root.appendChild(foot);
    }
    recenterInk(labsvg);
    return root;
  }

  const WR_LINE_PITCH_MM = 9.5;
  const WR_PAGES_MAX = 6;
  const WR_PAGES_KEY = "htms-mc-wr-pages-v1";

  function writtenPageCount() {
    const box = $("s-wr-pages") || $("t-wr-pages");
    if (box) {
      const n = Math.max(1, Math.min(WR_PAGES_MAX, Number(box.value) || WR_PAGES_MAX));
      try { sessionStorage.setItem(WR_PAGES_KEY, String(n)); } catch {}
      return n;
    }
    try {
      const n = Number(sessionStorage.getItem(WR_PAGES_KEY));
      if (n >= 1 && n <= WR_PAGES_MAX) return n;
    } catch {}
    return WR_PAGES_MAX;
  }

  function writtenPagesSelectHtml(id) {
    const cur = writtenPageCount();
    return '<label class="wr-pages">' + t("作答紙頁數", "Written pages") +
      '<select id="' + id + '">' +
      Array.from({ length: WR_PAGES_MAX }, (_, i) => {
        const n = i + 1;
        return '<option value="' + n + '"' + (n === cur ? " selected" : "") + ">" + n + "</option>";
      }).join("") +
      "</select></label>";
  }

  function sheetsForPrint(spec) {
    if (spec.kind === "written") {
      const pages = Math.max(1, Math.min(WR_PAGES_MAX, spec.writtenPages || writtenPageCount()));
      return Array.from({ length: pages }, (_, i) =>
        renderSheet({ ...spec, kind: "written", page: i + 1, writtenPages: pages })
      );
    }
    return [renderSheet({ ...spec, kind: "mc" })];
  }

  /* ---------- OMR ---------- */

  function canvasToGray(canvas) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const gray = new Uint8Array(canvas.width * canvas.height);
    const d = img.data;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      gray[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    }
    return { gray, w: canvas.width, h: canvas.height, img };
  }

  function downsampleGray(src, w, h, maxW) {
    if (w <= maxW) return { gray: src, w, h, scale: 1 };
    const scale = maxW / w;
    const nw = maxW;
    const nh = Math.max(1, Math.round(h * scale));
    const out = new Uint8Array(nw * nh);
    for (let y = 0; y < nh; y++) {
      const sy = Math.min(h - 1, Math.round(y / scale));
      for (let x = 0; x < nw; x++) {
        const sx = Math.min(w - 1, Math.round(x / scale));
        out[y * nw + x] = src[sy * w + sx];
      }
    }
    return { gray: out, w: nw, h: nh, scale };
  }

  function otsuThreshold(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, max = -1, thr = 120;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > max) {
        max = between;
        thr = t;
      }
    }
    return thr;
  }

  function findDarkSquaresAt(gray, w, h, thr, spec) {
    const minFrac = spec && spec.minFrac != null ? spec.minFrac : 0.012;
    const maxFrac = spec && spec.maxFrac != null ? spec.maxFrac : 0.14;
    const aspectLo = spec && spec.aspectLo != null ? spec.aspectLo : 0.62;
    const aspectHi = spec && spec.aspectHi != null ? spec.aspectHi : 1.55;
    const fillMin = spec && spec.fillMin != null ? spec.fillMin : 0.45;
    const bin = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++) bin[i] = gray[i] < thr ? 1 : 0;
    const seen = new Uint8Array(w * h);
    const comps = [];
    const stack = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i0 = y * w + x;
        if (!bin[i0] || seen[i0]) continue;
        stack.length = 0;
        stack.push(i0);
        seen[i0] = 1;
        let minx = x, maxx = x, miny = y, maxy = y, area = 0;
        while (stack.length) {
          const i = stack.pop();
          area++;
          const cx = i % w;
          const cy = (i - cx) / w;
          if (cx < minx) minx = cx;
          if (cx > maxx) maxx = cx;
          if (cy < miny) miny = cy;
          if (cy > maxy) maxy = cy;
          const nbs = [i - 1, i + 1, i - w, i + w];
          for (let k = 0; k < 4; k++) {
            const j = nbs[k];
            if (j < 0 || j >= bin.length || seen[j] || !bin[j]) continue;
            const nx = j % w;
            const ny = (j - nx) / w;
            if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        const bw = maxx - minx + 1;
        const bh = maxy - miny + 1;
        const aspect = bw / bh;
        const fill = area / (bw * bh);
        const minSide = Math.min(w, h);
        if (bw < minSide * minFrac || bh < minSide * minFrac) continue;
        if (bw > minSide * maxFrac || bh > minSide * maxFrac) continue;
        if (aspect < aspectLo || aspect > aspectHi) continue;
        if (fill < fillMin) continue;
        comps.push({
          minx, miny, maxx, maxy, bw, bh, area, fill,
          cx: (minx + maxx) / 2,
          cy: (miny + maxy) / 2,
          score: fill * Math.min(aspect, 1 / aspect) * Math.min(bw, bh)
        });
      }
    }
    comps.sort((a, b) => b.score - a.score);
    return comps;
  }

  function findDarkSquares(gray, w, h) {
    return findDarkSquaresAt(gray, w, h, Math.min(110, otsuThreshold(gray) - 8));
  }

  function pickCornerSquares(comps, w, h) {
    const regions = [
      { x0: 0, y0: 0, x1: w * 0.28, y1: h * 0.22 },
      { x0: w * 0.72, y0: 0, x1: w, y1: h * 0.22 },
      { x0: 0, y0: h * 0.78, x1: w * 0.28, y1: h },
      { x0: w * 0.72, y0: h * 0.78, x1: w, y1: h }
    ];
    const picked = [];
    for (let r = 0; r < 4; r++) {
      let best = null;
      for (let i = 0; i < comps.length; i++) {
        const c = comps[i];
        if (c.cx < regions[r].x0 || c.cx > regions[r].x1 || c.cy < regions[r].y0 || c.cy > regions[r].y1) continue;
        if (!best || c.score > best.score) best = c;
      }
      if (!best) return null;
      picked.push(best);
    }
    return picked;
  }

  function pickNearestCorners(comps, w, h) {
    if (!comps.length) return null;
    const cand = comps.slice(0, 16);
    const targets = [
      { x: w * 0.06, y: h * 0.05 },
      { x: w * 0.94, y: h * 0.05 },
      { x: w * 0.06, y: h * 0.95 },
      { x: w * 0.94, y: h * 0.95 }
    ];
    const used = new Set();
    const out = [];
    for (let t = 0; t < 4; t++) {
      let best = -1, bestD = 1e15;
      for (let i = 0; i < cand.length; i++) {
        if (used.has(i)) continue;
        const dx = cand[i].cx - targets[t].x;
        const dy = cand[i].cy - targets[t].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best < 0) return null;
      used.add(best);
      out.push(cand[best]);
    }
    return out;
  }

  function quadArea(pts) {
    if (!pts || pts.length < 4) return 0;
    const ring = [pts[0], pts[1], pts[3], pts[2]];
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) / 2;
  }

  function quadLooksLikePage(pts, w, h, spec) {
    if (!pts || pts.length < 4) return false;
    const minArea = spec && spec.minArea != null ? spec.minArea : 0.16;
    const minBal = spec && spec.minBal != null ? spec.minBal : 0.45;
    const pairBal = spec && spec.pairBal != null ? spec.pairBal : 0;
    const area = quadArea(pts);
    if (area < w * h * minArea) return false;
    const top = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const bot = Math.hypot(pts[3].x - pts[2].x, pts[3].y - pts[2].y);
    const left = Math.hypot(pts[2].x - pts[0].x, pts[2].y - pts[0].y);
    const right = Math.hypot(pts[3].x - pts[1].x, pts[3].y - pts[1].y);
    const avgW = (top + bot) / 2;
    const avgH = (left + right) / 2;
    if (avgW < 8 || avgH < 8) return false;
    const aspectLo = spec && spec.aspectLo != null ? spec.aspectLo : 0.62;
    const aspectHi = spec && spec.aspectHi != null ? spec.aspectHi : 2.5;
    const aspect = avgH / avgW;
    if (aspect < aspectLo || aspect > aspectHi) return false;
    if (top < avgW * minBal || bot < avgW * minBal || left < avgH * minBal || right < avgH * minBal) return false;
    if (pairBal) {
      if (Math.min(top, bot) / Math.max(top, bot) < pairBal) return false;
      if (Math.min(left, right) / Math.max(left, right) < pairBal) return false;
    }
    return true;
  }

  function pickSquaresNearQuad(comps, paper) {
    if (!comps || !paper) return null;
    const wPaper = Math.hypot(paper[1].x - paper[0].x, paper[1].y - paper[0].y);
    const hPaper = Math.hypot(paper[2].x - paper[0].x, paper[2].y - paper[0].y);
    const lim = Math.max(wPaper, hPaper) * 0.3;
    const lim2 = lim * lim;
    const used = new Set();
    const out = [];
    for (let i = 0; i < 4; i++) {
      let best = -1;
      let bestD = lim2;
      for (let k = 0; k < comps.length; k++) {
        if (used.has(k)) continue;
        const dx = comps[k].cx - paper[i].x;
        const dy = comps[k].cy - paper[i].y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      if (best < 0) return null;
      used.add(best);
      out.push(comps[best]);
    }
    return out;
  }

  function findPaperQuadAt(gray, w, h, thr) {
    const bin = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++) bin[i] = gray[i] > thr ? 1 : 0;
    const seen = new Uint8Array(w * h);
    const stack = [];
    let best = null;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i0 = y * w + x;
        if (!bin[i0] || seen[i0]) continue;
        stack.length = 0;
        stack.push(i0);
        seen[i0] = 1;
        let area = 0;
        let tl = { x: x, y: y, s: x + y };
        let tr = { x: x, y: y, s: y - x };
        let bl = { x: x, y: y, s: x - y };
        let br = { x: x, y: y, s: x + y };
        while (stack.length) {
          const i = stack.pop();
          area++;
          const cx = i % w;
          const cy = (i - cx) / w;
          const s1 = cx + cy;
          const s2 = cy - cx;
          const s3 = cx - cy;
          if (s1 < tl.s) tl = { x: cx, y: cy, s: s1 };
          if (s2 < tr.s) tr = { x: cx, y: cy, s: s2 };
          if (s3 < bl.s) bl = { x: cx, y: cy, s: s3 };
          if (s1 > br.s) br = { x: cx, y: cy, s: s1 };
          const nbs = [i - 1, i + 1, i - w, i + w];
          for (let k = 0; k < 4; k++) {
            const j = nbs[k];
            if (j < 0 || j >= bin.length || seen[j] || !bin[j]) continue;
            const nx = j % w;
            const ny = (j - nx) / w;
            if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        if (!best || area > best.area) {
          best = {
            area,
            pts: [
              { x: tl.x, y: tl.y },
              { x: tr.x, y: tr.y },
              { x: bl.x, y: bl.y },
              { x: br.x, y: br.y }
            ]
          };
        }
      }
    }
    if (!best || best.area < w * h * 0.18 || best.area > w * h * 0.94) return null;
    return best.pts;
  }

  function brightGlobalQuad(gray, w, h, thr) {
    let area = 0;
    let tl = null, tr = null, bl = null, br = null;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (gray[y * w + x] <= thr) continue;
        area++;
        const s1 = x + y, s2 = y - x, s3 = x - y;
        if (!tl || s1 < tl.s) tl = { x, y, s: s1 };
        if (!tr || s2 < tr.s) tr = { x, y, s: s2 };
        if (!bl || s3 < bl.s) bl = { x, y, s: s3 };
        if (!br || s1 > br.s) br = { x, y, s: s1 };
      }
    }
    if (area < w * h * 0.18 || area > w * h * 0.94 || !tl) return null;
    return [
      { x: tl.x, y: tl.y },
      { x: tr.x, y: tr.y },
      { x: bl.x, y: bl.y },
      { x: br.x, y: br.y }
    ];
  }

  function findPaperQuad(gray, w, h) {
    const otsu = otsuThreshold(gray);
    const raw = [otsu - 28, otsu - 12, otsu, Math.max(otsu + 4, 132), 72, 92, 112, 128, 148];
    const thrs = [];
    raw.forEach((t) => {
      const n = Math.max(40, Math.min(190, t | 0));
      if (thrs.indexOf(n) < 0) thrs.push(n);
    });
    const pageSpec = { minArea: 0.14, minBal: 0.5, pairBal: 0.52 };
    let best = null;
    thrs.forEach((thr) => {
      [findPaperQuadAt(gray, w, h, thr), brightGlobalQuad(gray, w, h, thr)].forEach((pts) => {
        if (!pts || !quadLooksLikePage(pts, w, h, pageSpec)) return;
        const area = quadArea(pts);
        if (!best || area > best.area) best = { pts, area };
      });
    });
    return best ? best.pts : null;
  }

  function mergeSquareComps(into, extra) {
    (extra || []).forEach((c) => {
      let hit = -1;
      let bestD = Math.min(c.bw, c.bh) * 0.72;
      bestD *= bestD;
      for (let i = 0; i < into.length; i++) {
        const dx = into[i].cx - c.cx;
        const dy = into[i].cy - c.cy;
        const d = dx * dx + dy * dy;
        const lim = Math.min(into[i].bw, into[i].bh) * 0.72;
        if (d <= lim * lim && d < bestD) {
          hit = i;
          bestD = d;
        }
      }
      if (hit < 0) into.push(c);
      else if (c.score > into[hit].score) into[hit] = c;
    });
    return into;
  }

  function findPageFiducials(gray, w, h) {
    const otsu = otsuThreshold(gray);
    const raw = [26, 34, 42, 52, 64, 80, 96, Math.min(110, otsu - 8), Math.max(22, Math.round(otsu * 0.22))];
    const thrs = [];
    raw.forEach((t) => {
      const n = Math.max(16, Math.min(140, t | 0));
      if (thrs.indexOf(n) < 0) thrs.push(n);
    });
    const spec = { minFrac: 0.01, maxFrac: 0.16, aspectLo: 0.55, aspectHi: 1.85, fillMin: 0.36 };
    const all = [];
    thrs.forEach((thr) => mergeSquareComps(all, findDarkSquaresAt(gray, w, h, thr, spec)));
    all.sort((a, b) => b.score - a.score);
    return all;
  }

  function rejectHeaderOmrSquares(comps, w, h) {
    if (!comps || comps.length < 2) return comps || [];
    const minSide = Math.min(w, h);
    const drop = new Set();
    for (let i = 0; i < comps.length; i++) {
      for (let j = i + 1; j < comps.length; j++) {
        const a = comps[i];
        const b = comps[j];
        const sa = Math.min(a.bw, a.bh);
        const sb = Math.min(b.bw, b.bh);
        if (sa > minSide * 0.03 || sb > minSide * 0.03) continue;
        const ratio = sa / sb;
        if (ratio < 0.62 || ratio > 1.6) continue;
        const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
        const side = (sa + sb) / 2;
        if (dist < side * 1.05 || dist > side * 4.4) continue;
        if (Math.abs(a.cy - b.cy) > side * 1.35) continue;
        const midX = (a.cx + b.cx) / 2;
        const midY = (a.cy + b.cy) / 2;
        if (midX < w * 0.28 || midX > w * 0.72) continue;
        if (midY > h * 0.28 && midY < h * 0.72) continue;
        drop.add(i);
        drop.add(j);
      }
    }
    return comps.filter((_, i) => !drop.has(i));
  }

  function pageCornerSized(comps) {
    if (!comps || comps.length < 4) return comps || [];
    const bySide = comps.slice().sort((a, b) => Math.min(b.bw, b.bh) - Math.min(a.bw, a.bh));
    const refC = bySide[Math.min(3, bySide.length - 1)];
    const ref = Math.min(refC.bw, refC.bh);
    return comps.filter((c) => Math.min(c.bw, c.bh) >= ref * 0.58);
  }

  function uniquePicked(picked) {
    if (!picked || picked.length < 4) return null;
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
      if (!picked[i]) return null;
      const k = picked[i].cx + "," + picked[i].cy;
      if (seen.has(k)) return null;
      seen.add(k);
    }
    return picked;
  }

  function pickExtremaSquares(comps) {
    if (!comps || comps.length < 4) return null;
    let tl = null, tr = null, bl = null, br = null;
    comps.forEach((c) => {
      const s1 = c.cx + c.cy;
      const s2 = c.cy - c.cx;
      const s3 = c.cx - c.cy;
      if (!tl || s1 < tl.s) tl = { c, s: s1 };
      if (!tr || s2 < tr.s) tr = { c, s: s2 };
      if (!bl || s3 < bl.s) bl = { c, s: s3 };
      if (!br || s1 > br.s) br = { c, s: s1 };
    });
    return uniquePicked([tl.c, tr.c, bl.c, br.c]);
  }

  function pickPageCornerFids(comps, paper, w, h) {
    const noHead = rejectHeaderOmrSquares(comps, w, h);
    const sized = pageCornerSized(noHead);
    const pools = [sized, noHead, comps];
    const fidSpec = { minArea: 0.1, minBal: 0.5, pairBal: 0.48, aspectLo: 0.62, aspectHi: 2.5 };
    for (let p = 0; p < pools.length; p++) {
      const pool = pools[p];
      if (!pool || pool.length < 4) continue;
      const tries = [
        paper ? pickSquaresNearQuad(pool, paper) : null,
        pickExtremaSquares(pageCornerSized(pool).length >= 4 ? pageCornerSized(pool) : pool),
        pickCornerSquares(pool, w, h),
        pickNearestCorners(pageCornerSized(pool).length >= 4 ? pageCornerSized(pool) : pool, w, h)
      ];
      for (let t = 0; t < tries.length; t++) {
        const picked = uniquePicked(tries[t]);
        if (!picked) continue;
        const pts = picked.map((c) => ({ x: c.cx, y: c.cy }));
        if (quadLooksLikePage(pts, w, h, fidSpec)) return picked;
      }
    }
    return null;
  }

  function rotateQuad(pts, k) {
    if (k === 1) return [pts[1], pts[3], pts[0], pts[2]];
    if (k === 2) return [pts[3], pts[2], pts[1], pts[0]];
    if (k === 3) return [pts[2], pts[0], pts[3], pts[1]];
    return [pts[0], pts[1], pts[2], pts[3]];
  }

  function orderQuadTLTRBLBR(pts) {
    if (!pts || pts.length < 4) return pts;
    let tl = null, tr = null, bl = null, br = null;
    pts.forEach((p) => {
      const s1 = p.x + p.y;
      const s2 = p.y - p.x;
      const s3 = p.x - p.y;
      if (!tl || s1 < tl.s) tl = { p, s: s1 };
      if (!tr || s2 < tr.s) tr = { p, s: s2 };
      if (!bl || s3 < bl.s) bl = { p, s: s3 };
      if (!br || s1 > br.s) br = { p, s: s1 };
    });
    if (!tl || !tr || !bl || !br) return pts;
    return [tl.p, tr.p, bl.p, br.p];
  }

  function distPointSeg(p, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
  }

  function nearestQuadEdge(pts, p) {
    const edges = [
      [pts[0], pts[1]],
      [pts[1], pts[3]],
      [pts[2], pts[3]],
      [pts[0], pts[2]]
    ];
    let best = 0, bestD = 1e15;
    for (let i = 0; i < 4; i++) {
      const d = distPointSeg(p, edges[i][0], edges[i][1]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function findHeaderPairMid(comps, cornerPts, scale) {
    const s = scale || 1;
    const corners = (cornerPts || []).map((p) => ({ x: p.x * s, y: p.y * s }));
    let fidRef = 0;
    corners.forEach((p) => {
      let best = null, bestD = 1e15;
      (comps || []).forEach((c) => {
        const d = Math.hypot(c.cx - p.x, c.cy - p.y);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      });
      if (best) fidRef += Math.min(best.bw, best.bh);
    });
    fidRef = corners.length ? fidRef / corners.length : 0;
    const maxSide = fidRef ? fidRef * 0.68 : 1e9;
    const minSide = fidRef ? fidRef * 0.2 : 0;
    const cand = (comps || []).filter((c) => {
      const side = Math.min(c.bw, c.bh);
      if (side < minSide || side > maxSide) return false;
      if (corners.some((p) => Math.hypot(c.cx - p.x, c.cy - p.y) < Math.max(12, side * 1.4))) return false;
      return true;
    });
    let best = null;
    for (let i = 0; i < cand.length; i++) {
      for (let j = i + 1; j < cand.length; j++) {
        const a = cand[i], b = cand[j];
        const sa = Math.min(a.bw, a.bh), sb = Math.min(b.bw, b.bh);
        const ratio = sa / sb;
        if (ratio < 0.62 || ratio > 1.6) continue;
        const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
        const side = (sa + sb) / 2;
        if (dist < side * 1.05 || dist > side * 4.6) continue;
        if (Math.abs(a.cy - b.cy) > side * 1.4 && Math.abs(a.cx - b.cx) > side * 1.4) continue;
        const score = Math.min(a.fill, b.fill) / (1 + Math.abs(sa - sb));
        if (!best || score > best.score) {
          best = {
            score,
            mid: { x: (a.cx + b.cx) / 2 / s, y: (a.cy + b.cy) / 2 / s }
          };
        }
      }
    }
    return best && best.mid;
  }

  function headerBandScore(gray, w, h, pts, t0, t1) {
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    let dark = 0, n = 0;
    for (let v = t0; v <= t1; v += 0.02) {
      for (let u = 0.18; u <= 0.82; u += 0.03) {
        const p = lerp(lerp(pts[0], pts[1], u), lerp(pts[2], pts[3], u), v);
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (gray[y * w + x] < 90) dark++;
        n++;
      }
    }
    return n ? dark / n : 0;
  }

  function orientHeaderUp(gray, w, h, pts, comps, scale) {
    pts = orderQuadTLTRBLBR(pts);
    const topLen = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const leftLen = Math.hypot(pts[2].x - pts[0].x, pts[2].y - pts[0].y);
    if (topLen > leftLen * 1.08) {
      const mid = findHeaderPairMid(comps, pts, scale);
      if (mid) {
        const dR = distPointSeg(mid, pts[1], pts[3]);
        const dL = distPointSeg(mid, pts[0], pts[2]);
        return dR < dL ? rotateQuad(pts, 3) : rotateQuad(pts, 1);
      }
      const a = rotateQuad(pts, 1);
      const b = rotateQuad(pts, 3);
      return headerBandScore(gray, w, h, a, 0.03, 0.18) >= headerBandScore(gray, w, h, b, 0.03, 0.18) ? a : b;
    }
    const mid = findHeaderPairMid(comps, pts, scale);
    if (mid) {
      const dTop = distPointSeg(mid, pts[0], pts[1]);
      const dBot = distPointSeg(mid, pts[2], pts[3]);
      if (dBot + 10 < dTop) return rotateQuad(pts, 2);
      return pts;
    }
    const sTop = headerBandScore(gray, w, h, pts, 0.03, 0.18);
    const sBot = headerBandScore(gray, w, h, pts, 0.82, 0.97);
    if (sBot > sTop * 1.7 + 0.05) return rotateQuad(pts, 2);
    return pts;
  }

  function findSheetCorners(canvas) {
    if (!canvas || !canvas.width || !canvas.height) return null;
    const full = canvasToGray(canvas);
    const small = downsampleGray(full.gray, full.w, full.h, 900);
    const paper = findPaperQuad(small.gray, small.w, small.h);
    const comps = findPageFiducials(small.gray, small.w, small.h);
    const picked = pickPageCornerFids(comps, paper, small.w, small.h);
    const scale = small.scale || 1;
    const fidSpec = { minArea: 0.1, minBal: 0.5, pairBal: 0.48, aspectLo: 0.62, aspectHi: 2.5 };
    const paperSpec = { minArea: 0.14, minBal: 0.5, pairBal: 0.52 };
    if (picked) {
      let pts = picked.map((c) => ({ x: c.cx / scale, y: c.cy / scale }));
      pts = orientHeaderUp(full.gray, full.w, full.h, pts, comps, scale);
      if (quadLooksLikePage(pts, full.w, full.h, fidSpec)) return { kind: "fid", pts };
    }
    if (paper) {
      let pts = paper.map((p) => ({ x: p.x / scale, y: p.y / scale }));
      pts = orientHeaderUp(full.gray, full.w, full.h, pts, comps, scale);
      if (quadLooksLikePage(pts, full.w, full.h, paperSpec)) return { kind: "paper", pts };
    }
    return null;
  }

  function warpCanvasToQuad(src, srcPts, destW, destH, destPts) {
    const H = homography(destPts, srcPts);
    if (!H) return null;
    const out = document.createElement("canvas");
    out.width = destW;
    out.height = destH;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    const srcData = sctx.getImageData(0, 0, src.width, src.height).data;
    const sw = src.width;
    const sh = src.height;
    const dctx = out.getContext("2d");
    const dst = dctx.createImageData(destW, destH);
    const d = dst.data;
    for (let y = 0; y < destH; y++) {
      for (let x = 0; x < destW; x++) {
        const p = applyH(H, x, y);
        const oi = (y * destW + x) * 4;
        const sx = p.x;
        const sy = p.y;
        if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) {
          d[oi] = d[oi + 1] = d[oi + 2] = 255;
          d[oi + 3] = 255;
          continue;
        }
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;
        for (let c = 0; c < 3; c++) {
          d[oi + c] = (
            srcData[i00 + c] * (1 - fx) * (1 - fy) +
            srcData[i10 + c] * fx * (1 - fy) +
            srcData[i01 + c] * (1 - fx) * fy +
            srcData[i11 + c] * fx * fy
          ) | 0;
        }
        d[oi + 3] = 255;
      }
    }
    dctx.putImageData(dst, 0, 0);
    return out;
  }

  function cropSheetToA4(src) {
    const found = findSheetCorners(src);
    if (!found) return src;
    const outW = 1240;
    const outH = Math.round(1240 * 297 / 210);
    let dest;
    if (found.kind === "fid") {
      const s = outW / 210;
      dest = [0, 1, 2, 3].map((i) => {
        const c = fidCenter(i);
        return { x: c.x * s, y: c.y * s };
      });
    } else {
      dest = [
        { x: 0, y: 0 },
        { x: outW - 1, y: 0 },
        { x: 0, y: outH - 1 },
        { x: outW - 1, y: outH - 1 }
      ];
    }
    return warpCanvasToQuad(src, found.pts, outW, outH, dest) || src;
  }

  function gaussSolve(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let i = 0; i < n; i++) {
      let piv = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
      if (Math.abs(M[piv][i]) < 1e-12) return null;
      if (piv !== i) {
        const tmp = M[i];
        M[i] = M[piv];
        M[piv] = tmp;
      }
      const div = M[i][i];
      for (let c = i; c <= n; c++) M[i][c] /= div;
      for (let r = 0; r < n; r++) {
        if (r === i) continue;
        const f = M[r][i];
        for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
      }
    }
    return M.map((row) => row[n]);
  }

  function homography(src, dst) {
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i++) {
      const x = src[i].x, y = src[i].y, X = dst[i].x, Y = dst[i].y;
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]);
      b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]);
      b.push(Y);
    }
    const h = gaussSolve(A, b);
    if (!h) return null;
    return h.concat([1]);
  }

  function applyH(H, x, y) {
    const w = H[6] * x + H[7] * y + H[8];
    if (Math.abs(w) < 1e-9) return { x: 0, y: 0 };
    return {
      x: (H[0] * x + H[1] * y + H[2]) / w,
      y: (H[3] * x + H[4] * y + H[5]) / w
    };
  }

  function sampleBilinear(gray, w, h, x, y) {
    if (x < 1 || y < 1 || x >= w - 2 || y >= h - 2) return null;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const i = y0 * w + x0;
    const a = gray[i], b = gray[i + 1], c = gray[i + w], d = gray[i + w + 1];
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
  }

  function sampleDisk(H, gray, w, h, cx, cy, r, inner) {
    const rad = r * (inner || 0.58);
    const step = Math.max(0.18, rad / 3.2);
    let sum = 0, n = 0;
    for (let dy = -rad; dy <= rad; dy += step) {
      for (let dx = -rad; dx <= rad; dx += step) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const p = applyH(H, cx + dx, cy + dy);
        const g = sampleBilinear(gray, w, h, p.x, p.y);
        if (g == null) continue;
        sum += g;
        n++;
      }
    }
    return n ? sum / n : 255;
  }

  function paperRef(H, gray, w, h) {
    return sampleDisk(H, gray, w, h, 100, 63.5, 2.4, 1);
  }

  function pickMarked(scores, paper, minLead) {
    const darkness = scores.map((s) => (paper - s) / Math.max(18, paper));
    let best = 0;
    let second = -1;
    for (let i = 1; i < darkness.length; i++) {
      if (darkness[i] > darkness[best]) {
        second = best;
        best = i;
      } else if (second < 0 || darkness[i] > darkness[second]) {
        second = i;
      }
    }
    const lead = second < 0 ? darkness[best] : darkness[best] - darkness[second];
    if (darkness[best] < 0.16) return { index: -1, flag: "blank", darkness, lead };
    if (lead < (minLead || 0.07) && second >= 0 && darkness[second] > 0.14) {
      return { index: -1, flag: "multi", darkness, lead };
    }
    return { index: best, flag: "", darkness, lead };
  }

  function sheetBitKey(H, gray, w, h, paper) {
    const bits = [];
    for (let i = 0; i < 3; i++) {
      const cx = L.bits.x0 + L.bits.size / 2 + i * L.bits.pitch;
      const cy = L.bits.y + L.bits.size / 2;
      const s = sampleDisk(H, gray, w, h, cx, cy, L.bits.size * 0.42, 1);
      bits.push((paper - s) / Math.max(18, paper) > 0.18 ? 1 : 0);
    }
    return bits.join("");
  }

  function readKind(H, gray, w, h, paper) {
    return sheetBitKey(H, gray, w, h, paper) === "110" ? "written" : "mc";
  }

  function readWrittenMark(H, gray, w, h, paper) {
    const pickRow = (row, maxV) => {
      const scores = [];
      for (let v = 0; v <= maxV; v++) {
        const c = scoreCenter(row, v);
        scores.push(sampleDisk(H, gray, w, h, c.x, c.y, L.mark.r, 0.62));
      }
      return pickMarked(scores, paper, 0.06);
    };
    const hun = pickRow(0, 1);
    const ten = pickRow(1, 9);
    const one = pickRow(2, 9);
    const any = [hun, ten, one].some((p) => p.index >= 0);
    if (!any) return { ok: false, score: null, flag: "" };
    if (hun.flag === "multi" || ten.flag === "multi" || one.flag === "multi") {
      return { ok: false, score: null, flag: "multi" };
    }
    const hunVal = hun.index < 0 ? 0 : hun.index;
    const tenVal = ten.index < 0 ? 0 : ten.index;
    const oneVal = one.index < 0 ? 0 : one.index;
    let score = hunVal * 100 + tenVal * 10 + oneVal;
    if (score > 100) score = 100;
    return { ok: true, score, flag: "" };
  }

  function fiducialFail() {
    return { ok: false, error: "fiducials", message: t("找不到定位方格。請整張紙入鏡、四角黑格勿裁走。", "Could not find corner marks. Keep all four black squares in view.") };
  }

  function oriDarkness(H, gray, w, h, paper) {
    const ref = paper != null ? paper : paperRef(H, gray, w, h);
    return (ref - sampleDisk(H, gray, w, h, L.ori.x + L.ori.w / 2, L.ori.y + L.ori.h / 2, 1.4, 1)) / Math.max(18, ref);
  }

  function fiducialInk(H, gray, w, h, paper) {
    return [0, 1, 2, 3].map((i) => {
      const c = fidCenter(i);
      return (paper - sampleDisk(H, gray, w, h, c.x, c.y, L.fidSize * 0.32, 1)) / Math.max(18, paper);
    });
  }

  function fiducialsPlausible(ink) {
    if (!ink || ink.length < 4) return false;
    return ink.every((d) => d > 0.2);
  }

  function pickReadFiducials(full, small) {
    const paper = findPaperQuad(small.gray, small.w, small.h);
    const comps = findPageFiducials(small.gray, small.w, small.h);
    let picked = pickPageCornerFids(comps, paper, small.w, small.h);
    const scale = small.scale || 1;
    if (!picked) {
      const loose = findDarkSquares(small.gray, small.w, small.h);
      picked = pickCornerSquares(loose, small.w, small.h) || pickNearestCorners(loose, small.w, small.h);
      picked = uniquePicked(picked);
    }
    if (!picked) return null;
    let pts = orderQuadTLTRBLBR(picked.map((c) => ({ x: c.cx / scale, y: c.cy / scale })));
    const fidSpec = { minArea: 0.08, minBal: 0.45, pairBal: 0.4, aspectLo: 0.62, aspectHi: 2.5 };
    if (!quadLooksLikePage(pts, full.w, full.h, fidSpec)) return null;
    pts = orientHeaderUp(full.gray, full.w, full.h, pts, comps, scale);
    return pts;
  }

  function readSheet(canvas, spec) {
    const n = Math.max(1, Math.min(60, (spec && spec.n) || 40));
    const full = canvasToGray(canvas);
    const small = downsampleGray(full.gray, full.w, full.h, 900);
    const ordered = pickReadFiducials(full, small);
    if (!ordered) return fiducialFail();
    const canon = [0, 1, 2, 3].map(fidCenter);
    let H = homography(canon, ordered);
    if (!H) return { ok: false, error: "homography", message: t("無法對齊掃描。", "Could not align the scan.") };

    const gray = full.gray, w = full.w, h = full.h;
    let paper = paperRef(H, gray, w, h);
    const oriDark = oriDarkness(H, gray, w, h, paper);
    if (oriDark < 0.12) {
      const swapped = [ordered[3], ordered[2], ordered[1], ordered[0]];
      const H2 = homography(canon, swapped);
      if (H2) {
        const paper2 = paperRef(H2, gray, w, h);
        const ori2 = oriDarkness(H2, gray, w, h, paper2);
        if (ori2 > oriDark + 0.04) {
          H = H2;
          paper = paper2;
        }
      }
    }
    paper = paperRef(H, gray, w, h);
    if (!fiducialsPlausible(fiducialInk(H, gray, w, h, paper))) return fiducialFail();

    const kind = (spec && spec.forceKind) || readKind(H, gray, w, h, paper);
    sheetKind = kind === "written" ? "written" : "mc";
    const digits = [];
    const digitFlags = [];
    const idDebug = [];
    for (let d = 0; d < 4; d++) {
      const scores = [];
      for (let v = 0; v < 10; v++) {
        const c = idCenter(d, v, kind);
        scores.push(sampleDisk(H, gray, w, h, c.x, c.y, L.id.r, 0.62));
      }
      const pick = pickMarked(scores, paper, 0.06);
      digits.push(pick.index < 0 ? "?" : String(pick.index));
      if (pick.flag) digitFlags.push("d" + (d + 1) + ":" + pick.flag);
      idDebug.push({ d, pick, scores: scores.map((s) => Math.round(s)) });
    }
    const stno = digits.join("");
    const parsed = parseStno(stno.replace(/\?/g, "0"));

    const kindScores = [0, 1].map((v) => {
      const c = hwCenter(0, v, kind);
      return sampleDisk(H, gray, w, h, c.x, c.y, L.hw.r, 0.62);
    });
    const kindPick = pickMarked(kindScores, paper, 0.06);
    const hwKind = kindPick.index === 0 ? "H" : kindPick.index === 1 ? "U" : "?";
    if (kindPick.flag) digitFlags.push("hw:" + kindPick.flag);
    const hwDigits = [];
    for (let d = 1; d < 3; d++) {
      const scores = [];
      for (let v = 0; v < 10; v++) {
        const c = hwCenter(d, v, kind);
        scores.push(sampleDisk(H, gray, w, h, c.x, c.y, L.hw.r, 0.62));
      }
      const pick = pickMarked(scores, paper, 0.06);
      hwDigits.push(pick.index < 0 ? "?" : String(pick.index));
      if (pick.flag) digitFlags.push("hw" + d + ":" + pick.flag);
    }
    const hwCode = hwKind + hwDigits.join("");
    const hwParsed = parseHwCode(hwCode);

    const result = {
      ok: true,
      kind,
      stno: /^\d{4}$/.test(stno) ? stno : stno,
      stnoOk: /^\d{4}$/.test(stno),
      stnoLabel: parsed && /^\d{4}$/.test(stno) ? parsed.label : "",
      hwCode: hwParsed ? hwParsed.code : hwCode,
      hwOk: !!hwParsed,
      hwLabel: hwParsed ? hwParsed.label : "",
      flags: digitFlags.slice(),
      answers: [],
      H,
      paper,
      preview: canvas,
      debug: { paper, digits: idDebug, q: [] }
    };

    if (kind === "written") {
      const mark = readWrittenMark(H, gray, w, h, paper);
      result.writtenItems = [];
      result.writtenScore = mark.score;
      result.writtenOk = mark.ok;
      if (mark.flag) result.flags.push("score:" + mark.flag);
      return result;
    }

    for (let k = 0; k < n; k++) {
      const scores = [];
      for (let o = 0; o < 4; o++) {
        const c = optCenter(k, o);
        scores.push(sampleDisk(H, gray, w, h, c.x, c.y, L.q.r, 0.6));
      }
      const pick = pickMarked(scores, paper, 0.065);
      if (k < 4 || pick.flag) result.debug.q.push({ k: k + 1, scores: scores.map((s) => Math.round(s)), darkness: pick.darkness.map((x) => Math.round(x * 1000) / 1000), flag: pick.flag, index: pick.index });
      if (pick.index < 0) {
        result.answers.push(pick.flag === "multi" ? "*" : "");
        if (pick.flag) result.flags.push("q" + (k + 1) + ":" + pick.flag);
      } else result.answers.push(OPTS[pick.index]);
    }
    return result;
  }

  function rotateCanvasTurns(src, turns) {
    const t = ((Number(turns) || 0) % 4 + 4) % 4;
    if (!src || !t) return src;
    const out = document.createElement("canvas");
    const w = src.width;
    const h = src.height;
    out.width = t % 2 ? h : w;
    out.height = t % 2 ? w : h;
    const ctx = out.getContext("2d");
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(t * Math.PI / 2);
    ctx.drawImage(src, -w / 2, -h / 2);
    return out;
  }

  function readFillScore(read, n) {
    if (!read || !read.ok) return -100;
    const want = Math.max(1, n || (read.answers || []).length || 1);
    const ans = Array.isArray(read.answers) ? read.answers : [];
    let filled = 0;
    let multi = 0;
    let blank = 0;
    for (let i = 0; i < want; i++) {
      const a = ans[i] || "";
      if (a === "*") multi += 1;
      else if (a) filled += 1;
      else blank += 1;
    }
    return filled * 12 - multi * 4 - blank + (read.stnoOk ? 8 : 0) + (read.hwOk ? 3 : 0);
  }

  function writtenReadScore(r) {
    if (!r || !r.ok) return -100;
    return (r.stnoOk ? 20 : 0) + (r.hwOk ? 8 : 0) + (r.writtenOk ? 5 : 0);
  }

  function readSheetAuto(canvas, spec) {
    const n = Math.max(1, Math.min(60, (spec && spec.n) || 40));
    const written = !!(spec && spec.forceKind === "written");
    const filledOf = (r) => (r && r.ok && Array.isArray(r.answers))
      ? r.answers.slice(0, n).filter((a) => a && a !== "*").length
      : 0;
    const first = readSheet(canvas, spec);
    if (written) {
      let best = first;
      let bestQ = writtenReadScore(first);
      if (first && first.ok && first.stnoOk) return first;
      for (let t = 1; t <= 3; t++) {
        const read = readSheet(rotateCanvasTurns(canvas, t), spec);
        const q = writtenReadScore(read);
        if (q > bestQ) {
          best = read;
          bestQ = q;
        }
      }
      return best || first || fiducialFail();
    }
    let best = first;
    let bestQ = readFillScore(first, n);
    if (first && first.ok && filledOf(first) >= Math.ceil(n * 0.55)) return first;
    for (let t = 1; t <= 3; t++) {
      const read = readSheet(rotateCanvasTurns(canvas, t), spec);
      const q = readFillScore(read, n);
      if (q > bestQ) {
        best = read;
        bestQ = q;
      }
    }
    if (best && best.ok && filledOf(best) >= Math.max(4, Math.ceil(n * 0.4))) return best;
    return (first && first.ok === false) ? first : (first || fiducialFail());
  }

  function fillDiskOnSheetCanvas(ctx, scale, cx, cy, r) {
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(cx * scale, cy * scale, r * scale * 0.82, 0, Math.PI * 2);
    ctx.fill();
  }

  function sheetToCanvas(sheetEl, scale) {
    const s = scale || 8;
    const w = Math.round(L.pageW * s);
    const h = Math.round(L.pageH * s);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#000";
    L.fid.forEach((p) => ctx.fillRect(p.x * s, p.y * s, L.fidSize * s, L.fidSize * s));
    ctx.fillRect(L.ori.x * s, L.ori.y * s, L.ori.w * s, L.ori.h * s);
    const bits = sheetEl.classList.contains("written") ? [1, 1, 0] : [1, 0, 1];
    for (let i = 0; i < 3; i++) {
      const x = (L.bits.x0 + i * L.bits.pitch) * s;
      const y = L.bits.y * s;
      const sz = L.bits.size * s;
      ctx.strokeStyle = "#000";
      ctx.lineWidth = Math.max(1, s * 0.3);
      ctx.strokeRect(x, y, sz, sz);
      if (bits[i]) ctx.fillRect(x, y, sz, sz);
    }
    return { canvas, ctx, scale: s };
  }

  function rasterizeSheet(spec, fills) {
    sheetKind = spec && spec.kind === "written" ? "written" : "mc";
    const host = el("div");
    host.style.cssText = "position:fixed;left:-4000px;top:0;width:210mm;";
    const sheet = renderSheet(spec);
    if (spec.kind === "written") sheet.classList.add("written");
    host.appendChild(sheet);
    recenterInk(sheet.querySelector(".mc-labsvg"));
    document.body.appendChild(host);
    const { canvas, ctx, scale } = sheetToCanvas(sheet, 7);
    document.body.removeChild(host);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = Math.max(1, 0.32 * scale);
    if (spec.kind !== "written") {
      const n = Math.max(1, Math.min(60, spec.n || 40));
      for (let k = 0; k < n; k++) {
        for (let o = 0; o < 4; o++) {
          const c = optCenter(k, o);
          ctx.beginPath();
          ctx.arc(c.x * scale, c.y * scale, L.q.r * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if ((spec.page || 1) === 1) {
      const rowMax = [1, 9, 9];
      for (let row = 0; row < 3; row++) {
        for (let v = 0; v <= rowMax[row]; v++) {
          const c = scoreCenter(row, v);
          ctx.beginPath();
          ctx.arc(c.x * scale, c.y * scale, L.mark.r * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    for (let d = 0; d < 4; d++) {
      for (let v = 0; v < 10; v++) {
        const c = idCenter(d, v);
        ctx.beginPath();
        ctx.arc(c.x * scale, c.y * scale, L.id.r * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    [0, 1].forEach((v) => {
      const c = hwCenter(0, v);
      ctx.beginPath();
      ctx.arc(c.x * scale, c.y * scale, L.hw.r * scale, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (let d = 1; d < 3; d++) {
      for (let v = 0; v < 10; v++) {
        const c = hwCenter(d, v);
        ctx.beginPath();
        ctx.arc(c.x * scale, c.y * scale, L.hw.r * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (fills) {
      if (fills.stno) {
        String(fills.stno).split("").forEach((ch, d) => {
          const v = Number(ch);
          if (d < 4 && v >= 0 && v <= 9) {
            const c = idCenter(d, v);
            fillDiskOnSheetCanvas(ctx, scale, c.x, c.y, L.id.r);
          }
        });
      }
      if (fills.hwCode) {
        const hw = String(fills.hwCode).toUpperCase();
        if (hw[0] === "H" || hw[0] === "U") {
          fillDiskOnSheetCanvas(ctx, scale, hwCenter(0, hw[0] === "H" ? 0 : 1).x, hwCenter(0, hw[0] === "H" ? 0 : 1).y, L.hw.r);
        }
        [1, 2].forEach((d) => {
          const v = Number(hw[d]);
          if (v >= 0 && v <= 9) {
            const c = hwCenter(d, v);
            fillDiskOnSheetCanvas(ctx, scale, c.x, c.y, L.hw.r);
          }
        });
      }
      (fills.answers || []).forEach((ans, k) => {
        const o = OPTS.indexOf(ans);
        if (o < 0) return;
        const c = optCenter(k, o);
        fillDiskOnSheetCanvas(ctx, scale, c.x, c.y, L.q.r);
      });
      if ((spec.page || 1) === 1 && fills.writtenScore != null && fills.writtenScore !== "") {
        const n = Math.max(0, Math.min(100, Math.round(Number(fills.writtenScore))));
        if (Number.isFinite(n)) {
          fillDiskOnSheetCanvas(ctx, scale, scoreCenter(0, Math.floor(n / 100)).x, scoreCenter(0, Math.floor(n / 100)).y, L.mark.r);
          fillDiskOnSheetCanvas(ctx, scale, scoreCenter(1, Math.floor((n % 100) / 10)).x, scoreCenter(1, Math.floor((n % 100) / 10)).y, L.mark.r);
          fillDiskOnSheetCanvas(ctx, scale, scoreCenter(2, n % 10).x, scoreCenter(2, n % 10).y, L.mark.r);
        }
      }
      (fills.extraMarks || []).forEach((m) => {
        const k = Number(m.q);
        const o = typeof m.opt === "number" ? m.opt : OPTS.indexOf(m.opt);
        if (!(k >= 0) || o < 0) return;
        const c = optCenter(k, o);
        fillDiskOnSheetCanvas(ctx, scale, c.x, c.y, L.q.r);
      });
    }
    return canvas;
  }

  async function selfTest() {
    const answers = ["A", "C", "B", "D", "A", "A", "B", "C", "D", "B", "C", "A"];
    const cases = [];
    const add = (name, spec, fills, forceKind, check) => {
      const canvas = rasterizeSheet(spec, fills);
      const read = readSheet(canvas, { n: spec.n || 20, forceKind });
      let error = "";
      try { error = check(read) || ""; } catch (err) { error = String(err && err.message || err); }
      cases.push({
        name,
        pass: !error,
        error,
        read: {
          ok: read.ok,
          stno: read.stno,
          hwCode: read.hwCode,
          kind: read.kind,
          writtenScore: read.writtenScore,
          writtenItems: read.writtenItems,
          answers: (read.answers || []).slice(0, 12),
          flags: read.flags
        }
      });
      return read;
    };
    const mcChi = { kind: "mc", n: 12, subject: "ECON-CHI", title: "SELFTEST", schoolName: "HTMS" };
    const mcEng = { kind: "mc", n: 12, subject: "ECON-ENG", title: "SELFTEST", schoolName: "HTMS" };
    const wrChi = { kind: "written", n: 20, subject: "BAFS-CHI", title: "WR-ZH", schoolName: "HTMS", page: 1 };
    const wrEng = { kind: "written", n: 20, subject: "BAFS-ENG", title: "WR-EN", schoolName: "HTMS", page: 1 };
    const wrBf = { kind: "written", n: 20, subject: "BF", title: "WR-BF", schoolName: "HTMS", page: 1 };
    const read = add("mc-zh-4101-H03", mcChi, { stno: "4101", hwCode: "H03", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "4101" || r.hwCode !== "H03") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    const utRead = add("mc-en-4203-U12", mcEng, { stno: "4203", hwCode: "U12", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "4203" || r.hwCode !== "U12") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    add("mc-f3-3108-H01", { ...mcChi, subject: "BF" }, { stno: "3108", hwCode: "H01", answers }, "mc", (r) => {
      if (r.stno !== "3108" || r.hwCode !== "H01") return "id/hw";
      return "";
    });
    add("mc-6501-U09", mcEng, { stno: "6501", hwCode: "U09", answers }, "mc", (r) => {
      if (r.stno !== "6501" || r.hwCode !== "U09") return "id/hw";
      return "";
    });
    add("mc-zh-4112-H00", mcChi, { stno: "4112", hwCode: "H00", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "4112" || r.hwCode !== "H00") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    add("mc-en-5301-U01", mcEng, { stno: "5301", hwCode: "U01", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "5301" || r.hwCode !== "U01") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    add("mc-zh-6404-H99", mcChi, { stno: "6404", hwCode: "H99", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "6404" || r.hwCode !== "H99") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    add("mc-en-0000-U08", mcEng, { stno: "0000", hwCode: "U08", answers }, "mc", (r) => {
      if (!r.ok || r.stno !== "0000" || r.hwCode !== "U08") return "id/hw";
      if (!answers.every((a, i) => r.answers[i] === a)) return "answers";
      return "";
    });
    add("wr-zh-total-73", wrChi, { stno: "4101", hwCode: "H01", writtenScore: 73 }, "written", (r) => {
      if (r.stno !== "4101" || r.hwCode !== "H01" || r.kind !== "written") return "id/hw/kind";
      if (r.writtenScore !== 73) return "score " + r.writtenScore;
      return "";
    });
    add("wr-en-total-100", wrEng, { stno: "4208", hwCode: "U05", writtenScore: 100 }, "written", (r) => {
      if (r.stno !== "4208" || r.hwCode !== "U05") return "id/hw";
      if (r.writtenScore !== 100) return "score " + r.writtenScore;
      return "";
    });
    add("wr-bf-total-8", wrBf, { stno: "3302", hwCode: "H15", writtenScore: 8 }, "written", (r) => {
      if (r.stno !== "3302" || r.hwCode !== "H15") return "id/hw";
      if (r.writtenScore !== 8) return "score " + r.writtenScore;
      return "";
    });
    add("wr-zh-total-0", wrChi, { stno: "4112", hwCode: "H02", writtenScore: 0 }, "written", (r) => {
      if (r.writtenScore !== 0) return "score " + r.writtenScore;
      return "";
    });
    add("wr-zh-total-99", wrChi, { stno: "5301", hwCode: "H07", writtenScore: 99 }, "written", (r) => {
      if (r.stno !== "5301" || r.hwCode !== "H07") return "id/hw";
      if (r.writtenScore !== 99) return "score " + r.writtenScore;
      return "";
    });
    add("wr-en-total-1", wrEng, { stno: "6404", hwCode: "U03", writtenScore: 1 }, "written", (r) => {
      if (r.writtenScore !== 1) return "score " + r.writtenScore;
      return "";
    });
    add("wr-total-88", wrChi, { stno: "4106", hwCode: "H04", writtenScore: 88 }, "written", (r) => {
      if (r.writtenScore !== 88) return "total " + r.writtenScore;
      return "";
    });
    add("wr-zeros-id", wrEng, { stno: "0000", hwCode: "H00", writtenScore: 40 }, "written", (r) => {
      if (r.stno !== "0000" || r.hwCode !== "H00") return "id/hw";
      if (r.writtenScore !== 40) return "total " + r.writtenScore;
      return "";
    });
    const forty = Array(40).fill("A");
    forty[0] = "B";
    forty[19] = "C";
    forty[20] = "D";
    forty[39] = "B";
    add("mc-40-q21", { ...mcChi, n: 40 }, { stno: "4111", hwCode: "H05", answers: forty }, "mc", (r) => {
      if (r.stno !== "4111" || r.hwCode !== "H05") return "id/hw";
      if (r.answers[0] !== "B") return "q1 " + r.answers[0];
      if (r.answers[19] !== "C") return "q20 " + r.answers[19];
      if (r.answers[20] !== "D") return "q21 " + r.answers[20];
      if (r.answers[39] !== "B") return "q40 " + r.answers[39];
      return "";
    });
    try {
      const pngCanvas = rasterizeSheet(mcChi, { stno: "4101", hwCode: "H03", answers });
      const pngBlob = await new Promise((resolve, reject) => {
        pngCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png");
      });
      const pngFile = new File([pngBlob], "homework.png", { type: "image/png" });
      if (!isSheetFile(pngFile)) throw new Error("accept");
      const pngPages = await fileToCanvases(pngFile);
      const pngRead = readSheetAuto(pngPages[0], { n: 12 });
      let pngErr = "";
      if (!pngRead.ok || pngRead.stno !== "4101" || pngRead.hwCode !== "H03") pngErr = "id/hw";
      else if (!answers.every((a, i) => pngRead.answers[i] === a)) pngErr = "answers";
      cases.push({ name: "png-upload", pass: !pngErr, error: pngErr, read: { ok: pngRead.ok, stno: pngRead.stno, hwCode: pngRead.hwCode } });
      const jpgBlob = await canvasToJpegBlob(pngCanvas, 0.88);
      const jpgFile = new File([jpgBlob], "homework.jpg", { type: "image/jpeg" });
      const jpgPages = await fileToCanvases(jpgFile);
      const jpgRead = readSheetAuto(jpgPages[0], { n: 12 });
      let jpgErr = "";
      if (!jpgRead.ok || jpgRead.stno !== "4101") jpgErr = "id";
      else if (jpgRead.answers[0] !== answers[0]) jpgErr = "q1";
      cases.push({ name: "jpg-upload", pass: !jpgErr, error: jpgErr, read: { ok: jpgRead.ok, stno: jpgRead.stno } });
      const rotCanvas = rotateCanvasTurns(rasterizeSheet(mcChi, { stno: "4101", hwCode: "H03", answers }), 1);
      const rotRead = readSheetAuto(rotCanvas, { n: 12, forceKind: "mc" });
      let rotErr = "";
      if (!rotRead.ok || rotRead.stno !== "4101" || rotRead.hwCode !== "H03") rotErr = "id/hw";
      else if (!answers.every((a, i) => rotRead.answers[i] === a)) rotErr = "answers";
      cases.push({ name: "rotate-90", pass: !rotErr, error: rotErr, read: { ok: rotRead.ok, stno: rotRead.stno, hwCode: rotRead.hwCode, answers: (rotRead.answers || []).slice(0, 4) } });
    } catch (err) {
      cases.push({ name: "png-upload", pass: false, error: String(err && err.message || err), read: {} });
    }
    const gapErr = layoutOverlapError();
    cases.push({ name: "layout-clearance", pass: !gapErr, error: gapErr, read: {} });
    const pass = cases.every((c) => c.pass);
    return { pass, cases, read, utRead, expect: { stno: "4101", hwCode: "H03", answers } };
  }

  function layoutOverlapError() {
    const minGap = 0.85;
    const far = (a, b, r) => {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      return Math.sqrt(dx * dx + dy * dy) + 1e-6 >= 2 * r + minGap;
    };
    for (let v = 0; v < 9; v++) {
      if (!far(idCenter(0, v), idCenter(0, v + 1), L.id.r)) return "id-row";
      if (!far(hwCenter(1, v), hwCenter(1, v + 1), L.hw.r)) return "hw-row";
    }
    if (!far(hwCenter(0, 0), hwCenter(0, 1), L.hw.r)) return "hw-kind";
    for (let d = 0; d < 3; d++) {
      if (!far(idCenter(d, 0), idCenter(d + 1, 0), L.id.r)) return "id-col";
    }
    if (!far(hwCenter(0, 0), hwCenter(1, 0), L.hw.r)) return "hw-col";
    if (!far(hwCenter(2, 0), hwCenter(1, 0), L.hw.r)) return "hw-col2";
    if (!far(scoreCenter(0, 0), scoreCenter(1, 0), L.mark.r)) return "mark-col";
    if (!far(scoreCenter(1, 0), scoreCenter(2, 0), L.mark.r)) return "mark-col2";
    for (let v = 0; v < 9; v++) {
      if (!far(scoreCenter(1, v), scoreCenter(1, v + 1), L.mark.r)) return "mark-row";
    }
    const lastId = idCenter(3, 9, "written");
    if (lastId.x + L.id.r + 1.5 > L.mark.x0 - 6.2) return "id-mark-gap";
    const qLabY = L.q.y0 - L.q.r - 2.45;
    if (lastId.y + L.id.r + 3.5 > qLabY) return "id-into-mc";
    if (L.q.y0 + 19 * L.q.rowPitch + L.q.r > 277.5) return "mc-bottom";
    if (scoreCenter(2, 0).x + L.mark.r > 191) return "mark-fid";
    if (L.mark.x0 - 6.2 + 4.2 > L.mark.x0 - L.mark.r - 0.55) return "mark-lab";
    if (L.head.x + L.head.w + 1.2 > L.hw.x0 - 8.6) return "date-hw-gap";
    if (L.head.x + MC_HEAD_W + 6 > hwCenter(0, 0, "mc").x - 8.6) return "mc-date-hw-gap";
    return "";
  }

  function mutateAnswers(key, wrongAt) {
    return key.map((k, i) => {
      if (wrongAt.indexOf(i) < 0) return k;
      const rest = OPTS.filter((o) => o !== k);
      return rest[i % rest.length];
    });
  }

  async function runReviewSim() {
    const mkAsg = (id, title, n, keyStr) => ({
      id,
      title,
      subject: "ECON",
      n,
      key: keyStr.split(""),
      open: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    const hw1 = mkAsg("sim-hw-h01", "Ch.1 功課 H01", 20, "ABCDABCDABCDABCDABCD");
    const hw2 = mkAsg("sim-hw-h02", "Ch.2 功課 H02", 20, "BCDABCDABCDABCDABCDA");
    const ut1 = mkAsg("sim-ut-u01", "Ch.1–2 統測 U01", 20, "DCBADCBADCBADCBADCBA");
    state.assignments = [hw1, hw2, ut1].concat(state.assignments.filter((a) => !String(a.id).startsWith("sim-")));
    state.mcSubmissions = state.mcSubmissions.filter((s) => !String(s.assignmentId).startsWith("sim-"));
    state.pdfSubmissions = state.pdfSubmissions.filter((s) => !String(s.assignmentId).startsWith("sim-"));

    const papers = [
      { asg: hw1, stno: "4101", hwCode: "H01", answers: hw1.key.slice(), note: "功課滿分" },
      { asg: hw1, stno: "4102", hwCode: "H01", answers: mutateAnswers(hw1.key, [15, 16, 17, 18, 19]), note: "功課 15/20" },
      { asg: hw1, stno: "4103", hwCode: "H01", answers: Array(20).fill("A"), note: "功課全填 A" },
      { asg: hw1, stno: "4104", hwCode: "H01", answers: hw1.key.map((k, i) => (i >= 16 ? "" : k)), note: "功課末四題空白" },
      { asg: hw1, stno: "4105", hwCode: "H01", answers: hw1.key.slice(), extraMarks: [{ q: 0, opt: "B" }], note: "功課 Q1 雙填" },
      { asg: hw1, stno: "4112", hwCode: "", answers: mutateAnswers(hw1.key, [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]), note: "功課未填編號" },
      { asg: hw2, stno: "4201", hwCode: "H02", answers: hw2.key.slice(), note: "功課2滿分 4B01" },
      { asg: hw2, stno: "4208", hwCode: "H02", answers: mutateAnswers(hw2.key, [1, 3, 5, 7, 9, 11]), note: "功課2 14/20" },
      { asg: hw2, stno: "4215", hwCode: "H02", answers: Array(20).fill("C"), note: "功課2 全 C" },
      { asg: ut1, stno: "4106", hwCode: "U01", answers: ut1.key.slice(), note: "統測滿分" },
      { asg: ut1, stno: "4109", hwCode: "U01", answers: mutateAnswers(ut1.key, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), note: "統測 10/20" },
      { asg: ut1, stno: "4304", hwCode: "U01", answers: Array(20).fill("A"), note: "統測全錯 4C04" }
    ];

    const specOf = (asg) => ({
      kind: "mc",
      n: asg.n,
      subject: asg.subject,
      title: asg.title,
      schoolName: state.schoolName || "HTMS"
    });

    const omr = [];
    const byAsg = new Map();
    for (let i = 0; i < papers.length; i++) {
      const p = papers[i];
      const canvas = rasterizeSheet(specOf(p.asg), {
        stno: p.stno,
        hwCode: p.hwCode,
        answers: p.answers,
        extraMarks: p.extraMarks
      });
      const read = readSheet(canvas, { n: p.asg.n, forceKind: "mc" });
      read.assignmentId = p.asg.id;
      const gExpect = gradeAnswers(p.answers.map((a, qi) => (p.extraMarks && p.extraMarks.some((m) => m.q === qi) ? "*" : a)), p.asg.key);
      const gRead = gradeAnswers(read.answers, p.asg.key);
      const row = {
        note: p.note,
        expect: { stno: p.stno, hwCode: p.hwCode || "", score: gExpect.score, max: gExpect.max },
        read: {
          ok: read.ok,
          stno: read.stno,
          stnoOk: read.stnoOk,
          hwCode: read.hwCode,
          hwOk: read.hwOk,
          answers: read.answers.slice(),
          flags: (read.flags || []).slice(),
          score: gRead.score,
          max: gRead.max
        },
        matchStno: read.stno === p.stno,
        matchHw: (p.hwCode ? read.hwCode === p.hwCode : !read.hwOk),
        matchAns: read.answers.every((a, qi) => {
          if (p.extraMarks && p.extraMarks.some((m) => m.q === qi)) return a === "*";
          return a === (p.answers[qi] || "");
        })
      };
      omr.push(row);
      if (!byAsg.has(p.asg.id)) byAsg.set(p.asg.id, { asg: p.asg, rows: [] });
      byAsg.get(p.asg.id).rows.push(read);
    }

    const writtenCanvas = rasterizeSheet({
      kind: "written",
      n: 20,
      subject: "ECON",
      title: hw1.title,
      schoolName: state.schoolName || "HTMS"
    }, { stno: "4101", hwCode: "H01", writtenScore: 73 });
    const writtenRead = readSheet(writtenCanvas, { n: 20, forceKind: "written" });

    for (const pack of byAsg.values()) {
      lastReview = pack.rows;
      await commitMc(pack.rows, pack.asg, "sim-scan");
    }
    await commitWritten([writtenRead], hw1, []);

    const analysis = [hw1, hw2, ut1].map((asg) => {
      const { rows, stats } = analysisOf(asg);
      const graded = rows.map((s) => {
        const g = gradeAnswers(s.answers, asg.key);
        return { stno: s.stno, hwCode: s.hwCode, score: g.score, max: g.max, classLabel: (parseStno(s.stno) || {}).label };
      }).sort((a, b) => String(a.stno).localeCompare(String(b.stno)));
      return {
        id: asg.id,
        title: asg.title,
        n: asg.n,
        scripts: graded.length,
        avg: graded.length ? Math.round(10 * graded.reduce((p, s) => p + (s.score || 0), 0) / graded.length) / 10 : 0,
        scores: graded,
        facility: stats.map((st) => ({ q: st.q, key: st.key, pct: st.pct, counts: st.counts }))
      };
    });

    saveState(state);
    teacherTab = "scores";
    renderApp();

    const failed = omr.filter((r) => !r.matchStno || !r.matchHw || !r.matchAns || !r.read.ok);
    return {
      pass: failed.length === 0 && writtenRead.stno === "4101" && writtenRead.hwCode === "H01" && writtenRead.kind === "written" && writtenRead.writtenScore === 73,
      paperCount: omr.length,
      failed: failed.map((r) => ({ note: r.note, expect: r.expect, read: r.read, matchStno: r.matchStno, matchHw: r.matchHw, matchAns: r.matchAns })),
      omr,
      written: { stno: writtenRead.stno, hwCode: writtenRead.hwCode, kind: writtenRead.kind, ok: writtenRead.ok, writtenScore: writtenRead.writtenScore },
      analysis
    };
  }

  /* ---------- files ---------- */

  function fitCanvas(src, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
    if (scale >= 0.98) return src;
    const c = document.createElement("canvas");
    c.width = Math.round(src.width * scale);
    c.height = Math.round(src.height * scale);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  async function pdfNumPages(file) {
    if (!isPdfFile(file) || !window.pdfjsLib) return 0;
    try {
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
      }
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      return Number(pdf.numPages) || 0;
    } catch {
      return 0;
    }
  }

  async function fileToCanvases(file) {
    if (isPdfFile(file)) {
      if (!window.pdfjsLib) throw new Error("pdfjs");
      if (pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
      }
      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const pages = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 2.15 });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
        pages.push(fitCanvas(canvas, 2800));
      }
      return pages;
    }
    const img = await decodeImageFile(file);
    return [fitCanvas(drawImageToCanvas(img), 2800)];
  }

  function currentSpec(state, assignment, kind) {
    const me = getSession();
    return {
      kind: kind || "mc",
      schoolName: state.schoolName || "HTMS",
      subject: assignment ? assignment.subject : "ECON-CHI",
      title: assignment ? assignment.title : "",
      n: assignment ? assignment.n : 40,
      prefillStno: getRole() === "student" && me ? me.stno : "",
      writtenPages: kind === "written" ? writtenPageCount() : 1,
      writtenParts: assignment ? writtenPartsOf(assignment) : []
    };
  }

  const GP_SHEET_KEY = "htms-mc-gp-sheet-v1";

  function loadGenericSheetDraft() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(GP_SHEET_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  function saveGenericSheetDraft() {
    try {
      sessionStorage.setItem(GP_SHEET_KEY, JSON.stringify({
        title: $("t-gp-title") ? $("t-gp-title").value.trim() : "",
        subject: $("t-gp-subj") ? $("t-gp-subj").value : "ECON-CHI",
        n: $("t-gp-n") ? $("t-gp-n").value : 40,
        pages: $("t-gp-wr-pages") ? $("t-gp-wr-pages").value : 2
      }));
    } catch {}
  }

  function genericSheetSpec(kind) {
    const d = loadGenericSheetDraft();
    const title = $("t-gp-title") ? $("t-gp-title").value.trim() : (d.title || "");
    const subject = ($("t-gp-subj") && $("t-gp-subj").value) || d.subject || teacherAsgSubject || "ECON-CHI";
    const n = Math.max(1, Math.min(60, Number($("t-gp-n") && $("t-gp-n").value) || Number(d.n) || 40));
    const pages = Math.max(1, Math.min(WR_PAGES_MAX, Number($("t-gp-wr-pages") && $("t-gp-wr-pages").value) || Number(d.pages) || 2));
    return {
      kind: kind || "mc",
      blank: true,
      schoolName: ($("t-school") && $("t-school").value.trim()) || state.schoolName || "HTMS",
      subject,
      title,
      n,
      prefillStno: "",
      writtenPages: kind === "written" ? pages : 1
    };
  }

  function genericSheetCardHtml(opts) {
    const d = loadGenericSheetDraft();
    const subj = d.subject || teacherAsgSubject || "ECON-CHI";
    const n = Math.max(1, Math.min(60, Number(d.n) || 40));
    const pages = Math.max(1, Math.min(WR_PAGES_MAX, Number(d.pages) || 2));
    const fold = !!(opts && opts.collapsed);
    const title = t("通用答題紙範本", "Blank answer sheets");
    const hint = '<p class="hint">' + t("未入系統也可先印。學號與功課／UT 圓圈留空，學生或老師之後自填。收卷後再在本頁建立作業、掃描入帳。", "Print these before the assignment is in the system. Class-no. and HW/UT bubbles are blank for later. After you collect the papers, create the assignment here and scan them in.") + "</p>";
    const fields =
      '<div class="field-pair">' +
        '<label>' + t("卷面標題（可選）", "Sheet title (optional)") +
          '<input id="t-gp-title" type="text" maxlength="80" value="' + escapeHtml(d.title || "") + '" placeholder="' + t("例如測驗／堂課", "e.g. quiz / classwork") + '"></label>' +
        '<label>' + t("科目（決定卷面語文）", "Subject (sets sheet language)") +
          '<select id="t-gp-subj">' +
            SUBJECTS.map((s) => '<option value="' + s.id + '"' + (subj === s.id ? " selected" : "") + ">" + t(s.zh, s.en) + "</option>").join("") +
          "</select></label>" +
      "</div>" +
      '<div class="field-pair">' +
        '<label>' + t("MC 題數（最多 60）", "MC items (max 60)") +
          '<input id="t-gp-n" type="number" min="1" max="60" value="' + n + '"></label>' +
        '<label class="wr-pages">' + t("作答紙頁數", "Written pages") +
          '<select id="t-gp-wr-pages">' +
            Array.from({ length: WR_PAGES_MAX }, (_, i) => {
              const v = i + 1;
              return '<option value="' + v + '"' + (v === pages ? " selected" : "") + ">" + v + "</option>";
            }).join("") +
          "</select></label>" +
      "</div>" +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="t-gp-print-mc">' + t("列印 MC 範本", "Print MC template") + "</button>" +
        '<button type="button" class="btn" id="t-gp-dl-mc">' + t("下載 MC 範本 PDF", "Download MC template") + "</button>" +
        '<button type="button" class="btn primary" id="t-gp-print-wr">' + t("列印作答紙範本", "Print written template") + "</button>" +
        '<button type="button" class="btn" id="t-gp-dl-wr">' + t("下載作答紙範本 PDF", "Download written template") + "</button>" +
      "</div>";
    if (fold) {
      return '<details class="card gp-sheet fold-card" id="t-gp-sheet"' + (workGpOpen ? " open" : "") + ">" +
        "<summary><span>" + title + '</span><span class="fold-hint">' + t("點開列印空白紙", "Tap to print blanks") + "</span></summary>" +
        '<div class="fold-body">' + hint + fields + "</div></details>";
    }
    return '<div class="card gp-sheet" id="t-gp-sheet"><h2>' + title + "</h2>" + hint + fields + "</div>";
  }

  function bindGenericSheetTools() {
    const fold = $("t-gp-sheet");
    if (fold && fold.tagName === "DETAILS") {
      fold.addEventListener("toggle", () => { workGpOpen = !!fold.open; });
    }
    ["t-gp-title", "t-gp-subj", "t-gp-n", "t-gp-wr-pages"].forEach((id) => {
      const box = $(id);
      if (box) box.addEventListener("change", saveGenericSheetDraft);
    });
    if ($("t-gp-print-mc")) $("t-gp-print-mc").onclick = () => {
      saveGenericSheetDraft();
      printSpec("mc", genericSheetSpec("mc"));
    };
    if ($("t-gp-dl-mc")) $("t-gp-dl-mc").onclick = () => {
      saveGenericSheetDraft();
      downloadSheetPdf("mc", genericSheetSpec("mc"));
    };
    if ($("t-gp-print-wr")) $("t-gp-print-wr").onclick = () => {
      saveGenericSheetDraft();
      printSpec("written", genericSheetSpec("written"));
    };
    if ($("t-gp-dl-wr")) $("t-gp-dl-wr").onclick = () => {
      saveGenericSheetDraft();
      downloadSheetPdf("written", genericSheetSpec("written"));
    };
  }

  function asgOpen(a) {
    return !!(a && a.open !== false);
  }

  function asgPaperOnly(a) {
    return !!(a && a.paperOnly);
  }

  function asgStudentSubmit(a) {
    if (!(asgOpen(a) && !asgPaperOnly(a))) return false;
    if (getRole() === "student") {
      if (asgReturnedToStudent(a, accountStno())) return false;
      return studentCanAccess(a, getSession());
    }
    return true;
  }

  function studentMcLockedAfterPublish(a) {
    return !!(a && getRole() === "student" && asgHasMc(a) && asgAnswersPublished(a) && studentLastMcScript(a));
  }

  function studentMcFrozen(a) {
    if (getRole() !== "student") return false;
    if (!asgStudentSubmit(a)) return true;
    return studentMcLockedAfterPublish(a);
  }

  function asgBadgeClass(a) {
    if (!asgOpen(a)) return "lock";
    if (asgDeadlinePassed(a)) return "due";
    if (asgPaperOnly(a)) return "paper";
    return "open";
  }

  function asgLockLabel(a) {
    if (!asgOpen(a)) return t("已上鎖", "Locked");
    if (asgDeadlinePassed(a)) return t("已到期", "Past due");
    if (asgPaperOnly(a)) return t("只收紙本", "Paper only");
    return t("開放提交", "Open");
  }

  function studentBlockReason(assignment) {
    if (getRole() === "student" && assignment && !studentCanAccess(assignment, getSession())) {
      return t("這份作業不屬於你的年級或科目。", "This assignment is not for your form or subject.");
    }
    if (getRole() === "student" && asgReturnedToStudent(assignment, accountStno())) {
      return t("老師已發還，不能再交或改答案。", "The teacher has returned this script. You cannot submit or change answers.");
    }
    if (studentMcLockedAfterPublish(assignment)) {
      return t("老師已發佈 MC 答案，不能再改或再交選擇題。", "MC answers are published. You cannot change or resubmit multiple-choice answers.");
    }
    if (asgStudentSubmit(assignment)) return "";
    if (!asgOpen(assignment)) return t("這份作業已上鎖，不能再交。", "This assignment is locked. Submissions are closed.");
    return t("這份只收紙本。請列印後交回老師，由老師掃描。", "This assignment is paper-only. Print the sheet, hand it in, and the teacher will scan it.");
  }

  function studentCanDeleteOriginals(assignment) {
    return getRole() === "student" && asgStudentSubmit(assignment);
  }

  function studentMayDeleteOriginal(assignment, rec) {
    if (!studentCanDeleteOriginals(assignment)) return false;
    if (!rec) return true;
    if (studentMcLockedAfterPublish(assignment) && fileKindOf(rec) === "mc") return false;
    return true;
  }

  function studentDeleteFailText(err, assignment) {
    if (err === "locked" || err === "paper-only" || err === "op" || err === "returned") {
      return studentBlockReason(assignment) || t("現在不能刪除這份原件。", "This original cannot be deleted now.");
    }
    if (err === "answers-published") {
      return t("老師已發佈 MC 答案，不能刪除已交的選擇題原件。", "MC answers are published. You cannot delete a submitted multiple-choice original.");
    }
    if (err === "in-use") {
      return t("這份原件仍被答卷使用，現在不能刪。", "This original is still attached to a submission, so it cannot be deleted.");
    }
    if (err === "missing") {
      return t("找不到這份原件。", "That original was not found.");
    }
    return t("未能刪除。請檢查網絡後再試。", "Could not delete. Check the network and try again.");
  }

  function studentMaxFilesText() {
    return t("一次最多上載 6 個檔。", "You can upload at most 6 files at a time.");
  }

  function studentAssignmentList(includeClosed) {
    const me = getSession();
    return (state.assignments || []).filter((a) => {
      if (!includeClosed && !asgOpen(a)) return false;
      return studentCanAccess(a, me);
    });
  }

  function ownTeacherAssignments(src) {
    const me = teacherAccount();
    if (!me) return [];
    return (src || state.assignments || []).filter((a) => a && assignmentOwner(a) === me);
  }

  function assignmentPool(includeClosed) {
    if (getRole() === "student") return studentAssignmentList(includeClosed);
    const list = ownTeacherAssignments();
    return includeClosed ? list : list.filter(asgOpen);
  }

  function readTeacherAsgFilters() {
    if (teacherAsgFiltersReady) return;
    teacherAsgFiltersReady = true;
    try {
      const raw = JSON.parse(sessionStorage.getItem(ASG_FILTER_KEY) || "null");
      if (raw && typeof raw === "object") {
        teacherAsgForm = normalizeForm(raw.form) || "";
        const sub = String(raw.subject || "").trim();
        teacherAsgSubject = normalizeSubjectId(sub) || sub || "";
        teacherAsgType = normalizeWorkType(raw.type) || "";
        if (teacherAsgForm && teacherAsgSubject && !subjectAllowedForForm(teacherAsgSubject, teacherAsgForm)) {
          teacherAsgSubject = "";
        }
      }
    } catch {}
  }

  function persistTeacherAsgFilters() {
    teacherAsgFiltersReady = true;
    try {
      sessionStorage.setItem(ASG_FILTER_KEY, JSON.stringify({
        form: teacherAsgForm,
        subject: teacherAsgSubject,
        type: teacherAsgType
      }));
    } catch {}
  }

  function asgMatchesTeacherFilter(a) {
    if (!a) return false;
    if (teacherAsgForm && asgForm(a) !== teacherAsgForm) return false;
    if (teacherAsgSubject) {
      const sub = normalizeSubjectId(a.subject) || String(a.subject || "");
      if (sub !== teacherAsgSubject) return false;
    }
    if (teacherAsgType && asgWorkType(a) !== teacherAsgType) return false;
    return true;
  }

  function teacherAssignmentList(includeClosed) {
    readTeacherAsgFilters();
    const list = includeClosed ? ownTeacherAssignments() : ownTeacherAssignments().filter(asgOpen);
    return list.filter(asgMatchesTeacherFilter);
  }

  function asgSelectOptionText(a, teacherFilter) {
    const bits = [];
    bits.push(a.title || t("未命名", "Untitled"));
    if (teacherFilter && !teacherAsgForm) {
      if (asgForm(a)) bits.push(formLabel(asgForm(a)));
    }
    if (!teacherFilter || !teacherAsgSubject) bits.push(subjectLabel(a.subject));
    const typeLab = asgTypeLabel(a);
    if (typeLab) bits.push(typeLab);
    if (teacherFilter) {
      const spec = asgCompositionLabel(a);
      if (spec) bits.push(spec);
      bits.push(asgLockLabel(a));
    } else if (!asgOpen(a) || asgPaperOnly(a) || asgDeadlinePassed(a)) {
      bits.push(asgLockLabel(a));
    }
    const due = asgDueHint(a);
    if (due && teacherFilter) bits.push(due);
    return bits.join(" · ");
  }

  function teacherSubjectFilterOptionsHtml() {
    readTeacherAsgFilters();
    const allowed = teacherAllowedSubjects(teacherAsgForm);
    const known = {};
    let html = allowed.map((s) => {
      known[s.id] = true;
      return '<option value="' + s.id + '"' + (teacherAsgSubject === s.id ? " selected" : "") + ">" + t(s.zh, s.en) + "</option>";
    }).join("");
    ownTeacherAssignments().forEach((a) => {
      const id = normalizeSubjectId(a.subject);
      if (!id || known[id]) return;
      if (teacherAsgForm && !subjectAllowedForForm(id, teacherAsgForm)) return;
      known[id] = true;
      html += '<option value="' + escapeHtml(id) + '"' + (teacherAsgSubject === id ? " selected" : "") + ">" +
        escapeHtml(subjectLabel(id)) + "</option>";
    });
    return html;
  }

  function assignmentSubjectOptionsHtml(asg) {
    const form = asgForm(asg);
    const list = teacherAllowedSubjects(form);
    const cur = normalizeSubjectId(asg && asg.subject) || "";
    const pick = (cur && list.some((s) => s.id === cur)) ? cur : ((list[0] && list[0].id) || "");
    let html = "";
    if (cur && !list.some((s) => s.id === cur)) {
      html += '<option value="' + escapeHtml(asg.subject) + '" selected>' + escapeHtml(subjectLabel(asg.subject)) + "</option>";
    }
    html += list.map((s) => '<option value="' + s.id + '"' + (pick === s.id ? " selected" : "") + ">" + t(s.zh, s.en) + "</option>").join("");
    return html;
  }

  function fillAssignmentSubjectSelect(sel, form, current) {
    if (!sel) return;
    const list = teacherAllowedSubjects(form);
    const cur = normalizeSubjectId(current) || "";
    const pick = (cur && list.some((s) => s.id === cur)) ? cur : ((list[0] && list[0].id) || "");
    sel.innerHTML = list.map((s) => '<option value="' + s.id + '"' + (pick === s.id ? " selected" : "") + ">" + t(s.zh, s.en) + "</option>").join("");
    if (pick) sel.value = pick;
  }

  function teacherAsgFilterSelectsHtml() {
    readTeacherAsgFilters();
    return (
      '<label>' + t("年級", "Form") + '<select id="t-asg-grade">' +
        '<option value=""' + (teacherAsgForm ? "" : " selected") + ">" + t("全部", "All") + "</option>" +
        teacherAllowedForms().map((f) => '<option value="' + f.id + '"' + (teacherAsgForm === f.id ? " selected" : "") + ">" + t(f.zh, f.en) + "</option>").join("") +
      "</select></label>" +
      '<label>' + t("科目", "Subject") + '<select id="t-asg-subj">' +
        '<option value=""' + (teacherAsgSubject ? "" : " selected") + ">" + t("全部", "All") + "</option>" +
        teacherSubjectFilterOptionsHtml() +
      "</select></label>" +
      '<label>' + t("類型", "Type") + '<select id="t-asg-type">' +
        '<option value=""' + (teacherAsgType ? "" : " selected") + ">" + t("全部", "All") + "</option>" +
        '<option value="H"' + (teacherAsgType === "H" ? " selected" : "") + ">" + t("功課", "HW") + "</option>" +
        '<option value="U"' + (teacherAsgType === "U" ? " selected" : "") + ">" + t("統測", "UT") + "</option>" +
        '<option value="C"' + (teacherAsgType === "C" ? " selected" : "") + ">" + t("堂課", "CW") + "</option>" +
      "</select></label>"
    );
  }

  function teacherAsgPickerHtml(asgLabel, opts) {
    const withNew = !!(opts && opts.withNew);
    const tail = (opts && opts.tailHtml) || "";
    return '<div class="asg-pick' + (withNew ? "" : " asg-pick-solo") + (tail ? " asg-pick-scores" : "") + '">' +
      teacherAsgFilterSelectsHtml() +
      '<label class="asg-pick-asg">' + asgLabel + '<select id="t-asg">' + assignmentSelectHtml("t-asg", true, true) + "</select></label>" +
      tail +
      (withNew ? '<label class="asg-pick-new"><span class="asg-pick-new-lab">&nbsp;</span><button type="button" class="btn" id="t-new">' + t("新增作業", "New assignment") + "</button></label>" : "") +
    "</div>";
  }

  function bindTeacherAsgFilters(onChange) {
    readTeacherAsgFilters();
    const go = () => {
      const formSel = $("t-asg-grade");
      const subjSel = $("t-asg-subj");
      teacherAsgForm = normalizeForm(formSel && formSel.value) || "";
      const rawSub = subjSel ? String(subjSel.value || "").trim() : "";
      teacherAsgSubject = normalizeSubjectId(rawSub) || rawSub;
      const typeSel = $("t-asg-type");
      teacherAsgType = normalizeWorkType(typeSel && typeSel.value) || "";
      if (teacherAsgForm && teacherAsgSubject && !subjectAllowedForForm(teacherAsgSubject, teacherAsgForm)) {
        teacherAsgSubject = "";
      }
      persistTeacherAsgFilters();
      if (onChange) onChange();
    };
    if ($("t-asg-grade")) $("t-asg-grade").onchange = go;
    if ($("t-asg-subj")) $("t-asg-subj").onchange = go;
    if ($("t-asg-type")) $("t-asg-type").onchange = go;
  }

  function openAssignments(stateObj) {
    const list = ((stateObj || state).assignments || []).filter(asgOpen);
    if (getRole() === "student") return list.filter((a) => studentCanAccess(a, getSession()));
    if (getRole() === "teacher") return list.filter((a) => assignmentOwner(a) === teacherAccount());
    return list;
  }

  /* ---------- UI ---------- */

  let state = defaultState();
  let teacherTab = "work";
  let workGpOpen = false;
  let roster = [];
  let teacherList = [];
  let myTeacherScope = { slots: [] };
  let studentRosterForm = "";
  let studentRosterSubject = "";
  let studentRosterFiltersReady = false;
  let lastReview = [];
  let lastAssignmentId = "";
  let pendingStudentFiles = { mc: [], written: [] };
  let teacherDraftAsg = null;
  let teacherAsgForm = "";
  let teacherAsgSubject = "";
  let teacherAsgType = "";
  let teacherAsgFiltersReady = false;
  let syncNote = "";
  let cloudWatchBound = false;
  let dueTimer = null;

  function setLang(en) {
    lang = en ? "en" : "zh";
    document.documentElement.lang = en ? "en" : "zh-HK";
    document.body.classList.toggle("en", en);
    document.querySelectorAll(".zh").forEach((n) => { n.hidden = !!en; });
    document.querySelectorAll(".en").forEach((n) => { n.hidden = !en; });
    $("btn-en").classList.toggle("active", en);
    $("btn-zh").classList.toggle("active", !en);
    const params = new URLSearchParams(location.search);
    params.set("lang", en ? "en" : "zh-hk");
    history.replaceState(null, "", "?" + params.toString() + location.hash);
    $("link-home").href = "../index.html?lang=" + (en ? "en" : "zh-hk");
    document.title = t("作業角", "Assignment Corner");
    renderApp();
    if ((params.get("sheet") || "") === "written") showWrittenSheetPreview();
  }

  function status(msg, isErr) {
    const eln = $("mc-status");
    if (!eln) return;
    eln.textContent = msg || "";
    eln.classList.toggle("err", !!isErr);
  }

  function studentSubmitOkText(kind) {
    if (kind === "web") {
      return t(
        "已提交，你可在老師上鎖前更改答案。老師只會批改最後一份作業。",
        "Submitted. You may change your answers before the teacher locks this assignment. The teacher will mark only your last attempt."
      );
    }
    return t(
      "已提交，你可在老師上鎖前重新提交。老師只會批改最後一份作業。",
      "Submitted. You may submit again before the teacher locks this assignment. The teacher will mark only your last attempt."
    );
  }

  function studentCloudFailText() {
    return t("未能同步到雲端。請檢查網絡後再交一次。", "Could not sync to the cloud. Check the network and submit again.");
  }

  let popupResolver = null;

  function hideAppPopup(result) {
    const box = $("mc-app-pop");
    if (box) box.hidden = true;
    const done = popupResolver;
    popupResolver = null;
    if (done) done(!!result);
  }

  function ensureAppPopup() {
    let box = $("mc-app-pop");
    if (box) return box;
    box = document.createElement("div");
    box.id = "mc-app-pop";
    box.className = "mc-pop";
    box.hidden = true;
    box.innerHTML =
      '<div class="mc-pop-card" role="dialog" aria-modal="true" aria-labelledby="mc-pop-msg">' +
        '<p class="mc-pop-msg" id="mc-pop-msg"></p>' +
        '<div class="mc-pop-actions">' +
          '<button type="button" class="btn mc-pop-cancel" hidden></button>' +
          '<button type="button" class="btn primary mc-pop-ok"></button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      if (box.classList.contains("is-busy")) return;
      if (e.target === box) hideAppPopup(false);
      else if (e.target.closest(".mc-pop-ok")) hideAppPopup(true);
      else if (e.target.closest(".mc-pop-cancel")) hideAppPopup(false);
    });
    return box;
  }

  function appPopup(msg, isErr) {
    if (!msg) return;
    if (popupResolver) hideAppPopup(false);
    const box = ensureAppPopup();
    box.classList.toggle("is-err", !!isErr);
    box.classList.remove("is-confirm");
    box.classList.remove("is-wide");
    box.classList.remove("is-preview");
    box.classList.remove("is-busy");
    box.querySelector(".mc-pop-msg").textContent = msg;
    const ok = box.querySelector(".mc-pop-ok");
    if (ok) {
      ok.hidden = false;
      ok.textContent = t("知道了", "OK");
    }
    const cancel = box.querySelector(".mc-pop-cancel");
    if (cancel) cancel.hidden = true;
    box.hidden = false;
  }

  function appBusy(msg) {
    const box = ensureAppPopup();
    box.classList.remove("is-err", "is-confirm", "is-wide", "is-preview");
    box.classList.add("is-busy");
    box.querySelector(".mc-pop-msg").textContent = msg || t("請稍候…", "Please wait…");
    const ok = box.querySelector(".mc-pop-ok");
    const cancel = box.querySelector(".mc-pop-cancel");
    if (ok) ok.hidden = true;
    if (cancel) cancel.hidden = true;
    box.hidden = false;
  }

  function appConfirm(msg, opts) {
    return new Promise((resolve) => {
      if (popupResolver) hideAppPopup(false);
      popupResolver = resolve;
      const box = ensureAppPopup();
      box.classList.remove("is-err", "is-busy");
      box.classList.add("is-confirm");
      box.classList.toggle("is-wide", !!(opts && (opts.wide || opts.html)));
      box.classList.toggle("is-preview", !!(opts && opts.preview));
      const msgEl = box.querySelector(".mc-pop-msg");
      if (opts && opts.html) msgEl.innerHTML = msg;
      else msgEl.textContent = msg;
      box.querySelector(".mc-pop-ok").textContent = (opts && opts.ok) || t("繼續繳交", "Submit anyway");
      const cancel = box.querySelector(".mc-pop-cancel");
      cancel.hidden = false;
      cancel.textContent = (opts && opts.cancel) || t("取消", "Cancel");
      box.hidden = false;
    });
  }

  async function confirmLateStudentSubmit(assignment) {
    if (getRole() !== "student" || !asgDeadlinePassed(assignment)) return true;
    if (!asgStudentSubmit(assignment)) return true;
    return appConfirm(lateSubmitWarnText());
  }

  function studentPopup(msg, isErr) {
    if (getRole() !== "student" || !msg) return;
    appPopup(msg, isErr);
  }

  function studentNotice(msg, isErr) {
    status(msg, !!isErr);
    studentPopup(msg, isErr);
  }

  function photoReselectOf(asg) {
    if (!asg) return null;
    if (asg.photoReselect && typeof asg.photoReselect === "object") return asg.photoReselect;
    const stno = normalizeStno(accountStno()) || String(accountStno() || "");
    const map = asg.photoReselects;
    if (!map || typeof map !== "object" || Array.isArray(map)) return null;
    return map[stno] || map[String(accountStno() || "")] || null;
  }

  function photoReselectMessage(asg) {
    const title = (asg && asg.title) || t("這份", "this");
    return t(
      "你的「" + title + "」功課，因為拍攝不清楚／不合規格，老師已按你上傳的原檔幫你重選答案並批改。如有問題，請跟老師聯繫。請下次提交功課時務必再三核對提交的檔案是否合符標準。",
      "For “" + title + "”, the photo was unclear or did not meet the required format. The teacher re-selected answers from your uploaded original and graded them. Contact the teacher if you have questions. Next time, check carefully that the submitted file meets the standard."
    );
  }

  function photoReselectSeenKey(asg, note) {
    return "htms-mc-photo-reselect:" + String((asg && asg.id) || "") + ":" + String((note && note.at) || "");
  }

  function maybePopupPhotoReselect(asg) {
    const note = photoReselectOf(asg);
    if (!note || note.seen) return;
    try {
      if (sessionStorage.getItem(photoReselectSeenKey(asg, note))) return;
      sessionStorage.setItem(photoReselectSeenKey(asg, note), "1");
    } catch {}
    studentPopup(photoReselectMessage(asg), false);
  }

  async function ackPhotoReselect(asg) {
    const note = photoReselectOf(asg);
    if (note) note.seen = true;
    if (asg && asg.photoReselect) asg.photoReselect.seen = true;
    await pushRemote("ackPhotoReselect", { assignmentId: asg && asg.id });
    paintStudentReview(asg);
  }

  function assignmentSelectHtml(id, includeClosed, teacherFilter) {
    if (teacherFilter) readTeacherAsgFilters();
    if (teacherFilter && !teacherAsgForm && !teacherDraftAsg) {
      return '<option value="">' + t("請先選年級", "Choose a form first") + "</option>";
    }
    const list = teacherFilter ? teacherAssignmentList(includeClosed) : assignmentPool(includeClosed);
    if (!list.length && !(teacherFilter && teacherDraftAsg)) {
      return '<option value="">' + t("（未有作業）", "(No assignment)") + "</option>";
    }
    const draftPick = !!(teacherFilter && teacherDraftAsg && !lastAssignmentId);
    const head = draftPick
      ? '<option value="" selected>' + t("（新作業）", "(New assignment)") + "</option>"
      : "";
    return head + list.map((a) =>
      '<option value="' + a.id + '"' + (!draftPick && a.id === lastAssignmentId ? " selected" : "") + ">" +
        escapeHtml(asgSelectOptionText(a, teacherFilter)) +
      "</option>"
    ).join("");
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function sourceLabel(s, rec) {
    if (s === "teacher-manual") return t("老師手輸入", "Entered by teacher");
    if (rec && rec.teacherCorrected) return t("老師按原檔重選", "Teacher reselected");
    if (s === "web") return t("網頁作答", "Web form");
    if (s === "student-upload") return t("學生上載", "Student upload");
    if (s === "teacher-scan" || s === "sim-scan") return t("掃描", "Scan");
    if (s === "teacher-mark") return t("老師批改", "Teacher mark");
    if (s === "official-answer") return t("全班答案卷", "Class answer");
    return String(s || "");
  }

  function selectedAssignment(selId) {
    const teacher = getRole() === "teacher";
    if (teacher && selId === "t-asg" && teacherDraftAsg && !lastAssignmentId) return teacherDraftAsg;
    const fromSel = ($(selId) && $(selId).value) || "";
    const id = fromSel || lastAssignmentId || "";
    const pool = teacher ? teacherAssignmentList(true) : assignmentPool(true);
    let asg = (id && pool.find((a) => a.id === id)) || null;
    if (!asg && !teacherDraftAsg) {
      asg = pool[0] || null;
    }
    if (asg) lastAssignmentId = asg.id;
    return asg;
  }

  function bindAsgSelect(onChange) {
    const sel = $("t-asg");
    if (!sel) return;
    if (teacherDraftAsg && !lastAssignmentId) {
      sel.value = "";
    } else if (lastAssignmentId && [...sel.options].some((o) => o.value === lastAssignmentId)) {
      sel.value = lastAssignmentId;
    } else if (sel.value) {
      lastAssignmentId = sel.value;
    }
    sel.onchange = () => {
      teacherDraftAsg = null;
      lastAssignmentId = sel.value;
      if (onChange) onChange();
    };
  }

  function printSpec(kind, spec) {
    const a = getRole() === "teacher" ? selectedAssignment("t-asg") : selectedAssignment("s-asg");
    spec = spec || currentSpec(state, a, kind);
    const root = $("print-root");
    root.innerHTML = "";
    sheetsForPrint(spec).forEach((sh) => placeSheet(root, sh));
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 50);
  }

  async function downloadSheetPdf(kind, spec) {
    if (!window.jspdf || !window.html2canvas) {
      printSpec(kind, spec);
      return;
    }
    const a = getRole() === "teacher" ? selectedAssignment("t-asg") : selectedAssignment("s-asg");
    spec = spec || currentSpec(state, a, kind);
    const holder = el("div");
    holder.style.cssText = "position:fixed;left:-5000px;top:0;background:#fff;";
    const sheets = sheetsForPrint(spec);
    sheets.forEach((sh) => placeSheet(holder, sh));
    document.body.appendChild(holder);
    const JsPDF = window.jspdf.jsPDF;
    const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    for (let i = 0; i < sheets.length; i++) {
      const canvas = await html2canvas(sheets[i], { scale: 2, backgroundColor: "#ffffff" });
      const img = canvas.toDataURL("image/jpeg", 0.92);
      if (i) doc.addPage();
      doc.addImage(img, "JPEG", 0, 0, 210, 297);
    }
    document.body.removeChild(holder);
    const fname = (kind === "written" ? "HTMS-written-" : "HTMS-MC-") +
      (spec.blank ? "template-" : "") + (spec.subject || "") + ".pdf";
    doc.save(fname);
  }

  let returnUploadBusy = false;

  function teacherFileLabel(r) {
    return String((r && r.file) || t("檔案", "File"));
  }

  function teacherHwMismatch(r, assignment) {
    const expect = assignmentHwCode(assignment);
    if (!expect || !r || !r.hwOk) return false;
    return String(r.hwCode || "").toUpperCase() !== expect;
  }

  function teacherHwClash(r, assignment) {
    if (r && r.hwOverride) return "";
    if (!teacherHwMismatch(r, assignment)) return "";
    const expect = assignmentHwCode(assignment);
    return teacherFileLabel(r) + " — " + t(
      "卷上功課編號是 " + r.hwCode + "，與這份作業（" + expect + "）不符，沒有入帳。",
      "Sheet is marked " + r.hwCode + ", which does not match this assignment (" + expect + "). Not filed."
    );
  }

  function teacherHwClashLine(r) {
    const who = r && r.stnoOk ? stnoLabel(r.stno) : t("未讀到學號", "No class no.");
    const hw = (r && r.hwCode) ? hwDisplay(r.hwCode) : "—";
    return who + " · " + teacherFileLabel(r) + " · " + t("卷上是 ", "Sheet marked ") + hw;
  }

  async function confirmTeacherHwOverride(assignment, clashes) {
    if (getRole() !== "teacher" || !clashes || !clashes.length) return true;
    const expect = assignmentHwCode(assignment);
    const expectLab = expect ? hwDisplay(expect) : "";
    const pick = (assignment && assignment.title) || t("這份作業", "this assignment");
    const pickLab = expectLab ? pick + "（" + expectLab + "）" : pick;
    const head = clashes.length === 1
      ? t(
          "這份卷上的功課編號是 " + hwDisplay(clashes[0].hwCode) + "，與你在「批改哪一份作業」選的「" + pickLab + "」不符。",
          "This sheet is marked " + hwDisplay(clashes[0].hwCode) + ", which does not match “" + pickLab + "” in Mark which assignment."
        )
      : t(
          "這批有 " + clashes.length + " 份卷上的功課編號，與你在「批改哪一份作業」選的「" + pickLab + "」不符：",
          clashes.length + " sheets in this batch are marked with a homework number that does not match “" + pickLab + "” in Mark which assignment:"
        );
    const ask = t(
      "是否仍按所選作業入分及上傳？按「不入帳」則這些檔不入帳；編號相符的其餘檔仍會入帳。",
      "File and score them under the selected assignment anyway? “Do not file” skips these files; matching sheets in the same batch are still filed."
    );
    const html = "<span>" + escapeHtml(head) + "</span>" +
      (clashes.length > 1
        ? '<ul class="mc-pop-list">' + clashes.map((r) => "<li>" + escapeHtml(teacherHwClashLine(r)) + "</li>").join("") + "</ul>"
        : "<span>" + escapeHtml(teacherHwClashLine(clashes[0])) + "</span>") +
      "<span>" + escapeHtml(ask) + "</span>";
    return appConfirm(html, {
      html: true,
      wide: true,
      ok: t("按所選作業入帳", "File under selected"),
      cancel: t("不入帳", "Do not file")
    });
  }

  async function applyTeacherHwOverride(rows, assignment) {
    if (getRole() !== "teacher") return;
    const clash = (rows || []).filter((r) => r && r.ok && !r.hwOverride && teacherHwMismatch(r, assignment));
    if (!clash.length) return;
    const ok = await confirmTeacherHwOverride(assignment, clash);
    clash.forEach((r) => {
      r.hwOverride = !!ok;
      r.hwRejected = !ok;
    });
  }

  function teacherStnoGuess(r) {
    const raw = String((r && (r.stnoGuess || r.stno)) || "").replace(/[^\d?]/g, "").slice(0, 4);
    return raw && raw !== "????" ? raw : "";
  }

  function closeTeacherStnoReview() {
    const box = $("stno-review");
    if (!box) return;
    box.querySelectorAll("img[data-stno-url]").forEach((img) => {
      try { URL.revokeObjectURL(img.getAttribute("data-stno-url")); } catch {}
    });
    box.hidden = true;
    box.innerHTML = "";
  }

  function previewUrlForRow(r) {
    if (!r) return "";
    if (r.fileBlob) {
      try { return URL.createObjectURL(r.fileBlob); } catch {}
    }
    if (r.preview && r.preview.toDataURL) {
      try { return r.preview.toDataURL("image/jpeg", 0.72); } catch {}
    }
    return "";
  }

  function sheetInkRatio(canvas) {
    if (!canvas || !canvas.getContext || !canvas.width || !canvas.height) return 0;
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return 0;
      const w = canvas.width;
      const h = canvas.height;
      const y0 = Math.floor(h * 0.22);
      const img = ctx.getImageData(0, y0, w, Math.max(1, h - y0));
      const d = img.data;
      let dark = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 16) {
        n += 1;
        if (d[i] < 96 && d[i + 1] < 96 && d[i + 2] < 96) dark += 1;
      }
      return n ? dark / n : 0;
    } catch {
      return 0;
    }
  }

  function pageHasHandwriting(r) {
    return sheetInkRatio(r && r.preview) >= 0.004;
  }

  function scanRowFlagHtml(r, assignment) {
    const bits = [];
    if (r && r.stnoOk) {
      bits.push('<span class="stno-review-flag">' + t("已讀學號", "Class no. read") + "</span>");
    } else {
      bits.push('<span class="stno-review-flag warn">' + t("未讀到學號，請老師填寫", "No class no. read — teacher must enter it") + "</span>");
    }
    if (r && r.prevStno) {
      const who = lookupName(r.prevStno);
      bits.push('<span class="stno-review-flag warn">' +
        t("上一頁是 ", "Previous page was ") +
        escapeHtml(stnoLabel(r.prevStno) || r.prevStno) +
        (who ? " · " + escapeHtml(who) : "") +
        t("（不自動入帳）", " (not filed automatically)") +
        "</span>");
    }
    if (r && r.hwOk) bits.push('<span class="stno-review-flag">' + escapeHtml(hwDisplay(r.hwCode)) + "</span>");
    if (assignment && teacherHwMismatch(r, assignment)) {
      bits.push('<span class="stno-review-flag warn">' + t("功課編號與所選作業不符", "HW code does not match this assignment") + "</span>");
    }
    if (!pageHasHandwriting(r) && !(r && r.stnoOk) && !(r && r.hwOk)) {
      bits.push('<span class="stno-review-flag">' + t("空白頁，預設不入帳", "Blank page, will not file") + "</span>");
    }
    if (r && r.kind !== "written" && assignment && asgHasMc(assignment) && Array.isArray(r.answers) && r.answers.length) {
      const gr = gradeAnswers(r.answers, assignment.key, mcMarkList(assignment));
      if (gr && gr.score != null && gr.max) {
        bits.push('<span class="stno-review-flag ok">' + t("MC ", "MC ") + fmtMark(gr.score) + "/" + fmtMark(gr.max) + "</span>");
      }
    }
    if (r && r.kind === "written") {
      if (r.writtenOk && r.writtenScore != null && r.writtenScore !== "") {
        bits.push('<span class="stno-review-flag ok">' + t("已讀分數 ", "Mark read ") + fmtMark(r.writtenScore) + "</span>");
      } else if (r.sheetOk) {
        bits.push('<span class="stno-review-flag warn">' + t("評分欄未讀到分數，請手填", "No mark read from the score column — type it") + "</span>");
      } else {
        bits.push('<span class="stno-review-flag warn">' + t("請填老師給分", "Enter the teacher’s mark") + "</span>");
      }
    }
    return bits.join("");
  }

  function scanRowIsWritten(r) {
    return !!(r && r.kind === "written");
  }

  function scanMarkInputHtml(r, max) {
    if (!scanRowIsWritten(r)) return "";
    const pre = (r.writtenOk && r.writtenScore != null && r.writtenScore !== "") ? String(r.writtenScore) : "";
    return '<div class="stno-review-marks">' +
      '<label>' + t("得分（Mark）", "Mark") +
        '<input class="stno-review-mark" type="number" min="0" max="' + max + '" step="0.5" inputmode="decimal" value="' +
          escapeHtml(pre) + '"></label>' +
      '<span class="stno-review-max-lab">/ ' + fmtMark(max) + "</span>" +
    "</div>";
  }

  function parseScanMarkInput(raw, max) {
    const s = String(raw || "").trim();
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    const cap = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 100;
    return Math.max(0, Math.min(cap, n));
  }

  function scanDigits(raw) {
    return String(raw || "").replace(/\D/g, "").slice(0, 4);
  }

  function scanStnoComplete(raw) {
    const v = scanDigits(raw);
    return /^\d{4}$/.test(v) ? v : "";
  }

  function scanScoreFilled(r) {
    if (!r || r.writtenScore == null || r.writtenScore === "") return null;
    const n = Number(r.writtenScore);
    return Number.isFinite(n) ? n : null;
  }

  function scanReviewStudentPool(assignment) {
    const map = new Map();
    const add = (stno, name, realName) => {
      const id = String(stno || "").replace(/\.0$/, "").trim();
      if (!/^\d{4}$/.test(id)) return;
      let rec = map.get(id);
      if (!rec) {
        rec = { stno: id, name: "", realName: "" };
        map.set(id, rec);
      }
      if (!rec.realName && realName) rec.realName = String(realName).trim();
      if (!rec.name && name) rec.name = String(name).trim();
    };
    officialRowsForAssignment(assignment).forEach((row) => {
      if (row) add(row.stno, row.name, row.realName);
    });
    try {
      currentRoster().forEach((a) => {
        if (a) add(a.stno, a.name, a.realName);
      });
    } catch {}
    return [...map.values()].sort((a, b) => String(a.stno).localeCompare(String(b.stno), undefined, { numeric: true }));
  }

  function chooseSharedScanScore(group) {
    const filled = [];
    (group || []).forEach((item) => {
      const score = scanScoreFilled(item.r);
      if (score == null) return;
      filled.push({ order: item.i, score, at: Number(item.r.writtenScoreSetAt) || 0 });
    });
    if (!filled.length) return { score: null, at: 0 };
    const touched = filled.filter((x) => x.at > 0);
    if (touched.length) {
      touched.sort((a, b) => (a.at - b.at) || (b.order - a.order));
      const win = touched[touched.length - 1];
      return { score: win.score, at: win.at };
    }
    filled.sort((a, b) => a.order - b.order);
    return { score: filled[0].score, at: 0 };
  }

  function writeSharedScanScore(group, score, max, at) {
    (group || []).forEach((item) => {
      const r = item.r;
      if (!scanRowIsWritten(r)) return;
      if (score == null) {
        r.writtenOk = false;
        r.writtenScore = null;
        r.writtenScoreSetAt = at || 0;
        return;
      }
      r.writtenOk = true;
      r.writtenScore = score;
      if (max) r.writtenMax = max;
      r.writtenScoreSetAt = at || 0;
    });
  }

  function unifyScanPageScores(pages, stnoOf, max) {
    const groups = new Map();
    (pages || []).forEach((r, i) => {
      if (!scanRowIsWritten(r)) return;
      const stno = scanStnoComplete(stnoOf(r, i));
      if (!stno) return;
      if (!groups.has(stno)) groups.set(stno, []);
      groups.get(stno).push({ r, i });
    });
    groups.forEach((group) => {
      if (group.length < 2) return;
      const chosen = chooseSharedScanScore(group);
      writeSharedScanScore(group, chosen.score, max, chosen.at);
    });
  }

  function pullScanMarkInput(r, raw, max) {
    const typed = parseScanMarkInput(raw, max);
    const prev = scanScoreFilled(r);
    if (typed === prev) return false;
    r.writtenScoreSetAt = Date.now();
    if (typed == null) {
      r.writtenOk = false;
      r.writtenScore = null;
    } else {
      r.writtenOk = true;
      r.writtenScore = typed;
      r.writtenMax = max;
    }
    return true;
  }

  function scanMarkFollowHtml(score, max) {
    const shown = score == null ? t("尚未填", "not entered") : fmtMark(score);
    return '<p class="stno-review-shared hint">' +
      t("與此生其他頁同一分數：", "Same mark as this student’s other pages: ") +
      '<b class="stno-review-shared-val">' + escapeHtml(String(shown)) + "</b>" +
      (score == null ? "" : ' <span class="stno-review-max-lab">/ ' + fmtMark(max) + "</span>") +
      "</p>";
  }

  function scanMarkHostFor(r, i, pages, max) {
    if (!scanRowIsWritten(r)) return "";
    const stno = (r.stnoOk && scanStnoComplete(r.stno)) ? String(r.stno) : "";
    if (stno) {
      let first = -1;
      let count = 0;
      pages.forEach((o, j) => {
        if (!scanRowIsWritten(o) || !o.stnoOk || String(o.stno) !== stno) return;
        count += 1;
        if (first < 0) first = j;
      });
      if (count >= 2 && i !== first) return scanMarkFollowHtml(scanScoreFilled(r), max);
    }
    return scanMarkInputHtml(r, max);
  }

  function reviewTeacherScanBatch(rows, assignment) {
    const pages = (rows || []).filter((r) => r && r.ok);
    if (!pages.length) return Promise.resolve(true);
    return new Promise((resolve) => {
      let box = $("stno-review");
      if (!box) {
        box = el("div", "mc-reselect");
        box.id = "stno-review";
        document.body.appendChild(box);
      }
      const done = (ok) => {
        closeTeacherStnoReview();
        resolve(!!ok);
      };
      const showWrittenMarks = pages.some(scanRowIsWritten);
      const fullMark = showWrittenMarks ? writtenMaxOf(assignment) : 0;
      const schemeText = showWrittenMarks ? writtenSchemeLegendText(assignment) : "";
      const pool = scanReviewStudentPool(assignment);
      if (showWrittenMarks) {
        unifyScanPageScores(pages, (r) => (r.stnoOk ? r.stno : ""), fullMark);
      }
      const items = pages.map((r, i) => {
        const url = previewUrlForRow(r);
        const prefill = (r.stnoOk && /^\d{4}$/.test(String(r.stno || ""))) ? String(r.stno) : "";
        return '<div class="stno-review-item' + (prefill ? "" : " needs-stno") + '" data-stno-i="' + i + '">' +
          (url
            ? '<img src="' + url + '" alt="" data-stno-url="' + (url.indexOf("blob:") === 0 ? url : "") + '">'
            : '<div class="stno-review-meta">' + escapeHtml(teacherFileLabel(r)) + "</div>") +
          '<div>' +
            '<p class="stno-review-meta">' + escapeHtml(teacherFileLabel(r)) + "</p>" +
            scanRowFlagHtml(r, assignment) +
            '<div class="stno-review-pick">' +
              '<button type="button" class="btn stno-review-pick-btn">' + t("從名單選學生", "Choose student") + "</button>" +
              '<div class="stno-review-menu" hidden>' +
                '<input class="stno-review-find" type="search" autocomplete="off" placeholder="' +
                  escapeHtml(t("學號或姓名", "Class no. or name")) + '">' +
                '<div class="stno-review-suggest"></div>' +
              "</div>" +
            "</div>" +
            '<div class="stno-review-stno-row">' +
              '<label>' + t("學號（4 位）", "Class no. (4 digits)") +
                '<input class="stno-review-in" inputmode="numeric" maxlength="4" autocomplete="off" value="' +
                  escapeHtml(prefill) + '"></label>' +
              (i > 0
                ? '<button type="button" class="btn stno-review-same">' + t("同上", "Same as above") + "</button>"
                : "") +
            "</div>" +
            (showWrittenMarks ? '<div class="stno-review-markhost">' + scanMarkHostFor(r, i, pages, fullMark) + "</div>" : "") +
            '<p class="stno-review-name hint"></p>' +
          "</div></div>";
      }).join("");
      box.hidden = false;
      box.innerHTML =
        '<div class="mc-reselect-card">' +
          "<h3>" + t("預覽後確認入帳（" + pages.length + " 頁）", "Preview and confirm filing (" + pages.length + " pages)") + "</h3>" +
          '<p class="hint">' + t(
            "黃框是沒塗學號的頁，不會默認跟上一個人。可按「同上」套用上一頁學號，或從名單選學生，或直接填學號才入帳；留空則該頁不入帳。點圖可放大。",
            "Yellow frames have no filled class no. and are not assumed to belong to the previous student. Same as above copies the class no. from the page above. Or choose a student, or type a class no. to file that page; leave blank to skip it. Tap a picture to enlarge."
          ) + "</p>" +
          (showWrittenMarks
            ? '<div class="stno-review-maxbar">' +
                '<label>' + t("長題滿分（可改）", "Written full marks (editable)") +
                  '<input id="stno-review-max" type="number" min="1" max="100" step="0.5" value="' + fullMark + '"></label>' +
                (schemeText
                  ? '<p class="hint" style="margin:0">' + t("佔分：", "Scheme: ") + escapeHtml(schemeText) + t("。這裡仍填一個總分。", ". Still enter one total.") + "</p>"
                  : "") +
                '<p class="hint" style="margin:0">' + t(
                  "原先設定為 " + fmtMark(fullMark) + "。系統會讀官方卷右側評分欄已塗的總分，可核對或手改。留空則今次不入該生分數。同一學生多頁只填一次，確認後寫入該生每一頁。確認後分數與卷一併備好，之後可直接發還。",
                  "Originally set to " + fmtMark(fullMark) + ". The system reads the total from the official sheet’s score column; check or type it. Leave blank to skip the mark this time. If a student has several pages, enter the mark once; confirm writes it onto every page of that student. After confirm, marks and scripts are ready to return."
                ) + "</p>" +
              "</div>"
            : "") +
          '<div class="stno-review-list">' + items + "</div>" +
          '<div class="actions">' +
            '<button type="button" class="btn primary" id="stno-review-ok">' + t("確認入帳", "Confirm and file") + "</button>" +
            '<button type="button" class="btn" id="stno-review-skip">' + t("取消，不入帳", "Cancel, do not file") + "</button>" +
          "</div>" +
        "</div>";
      const paintName = (inp) => {
        const wrap = inp.closest(".stno-review-item");
        const out = wrap && wrap.querySelector(".stno-review-name");
        if (!out) return;
        const v = scanDigits(inp.value);
        if (inp.value !== v) inp.value = v;
        if (wrap) wrap.classList.toggle("needs-stno", !scanStnoComplete(v));
        if (!scanStnoComplete(v)) {
          out.textContent = t("此頁不入帳", "This page will not be filed");
          return;
        }
        const name = lookupName(v);
        out.textContent = name ? stnoLabel(v) + " · " + name : stnoLabel(v);
      };
      const currentMax = () => {
        const maxInp = box.querySelector("#stno-review-max");
        return Math.max(1, Math.min(100, Number(maxInp && maxInp.value) || fullMark || 100));
      };
      const stnoInputOf = (i) => box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-in');
      const copyMarkToSameStudent = (sourceIndex, max) => {
        const srcItem = box.querySelector('.stno-review-item[data-stno-i="' + sourceIndex + '"]');
        const stno = scanStnoComplete(srcItem && srcItem.querySelector(".stno-review-in") && srcItem.querySelector(".stno-review-in").value);
        const src = pages[sourceIndex];
        if (!stno || !src) return;
        const score = scanScoreFilled(src);
        const at = Number(src.writtenScoreSetAt) || 0;
        pages.forEach((r, i) => {
          if (!scanRowIsWritten(r)) return;
          const other = scanStnoComplete(stnoInputOf(i) && stnoInputOf(i).value);
          if (other !== stno) return;
          if (score == null) {
            r.writtenOk = false;
            r.writtenScore = null;
          } else {
            r.writtenOk = true;
            r.writtenScore = score;
            r.writtenMax = max;
          }
          r.writtenScoreSetAt = at;
          if (i === sourceIndex) return;
          const note = box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-shared');
          if (note) {
            note.outerHTML = scanMarkFollowHtml(score, max);
          }
        });
      };
      const paintMarkHosts = (max) => {
        const role = [];
        const seen = new Map();
        pages.forEach((r, i) => {
          if (!scanRowIsWritten(r)) {
            role[i] = "none";
            return;
          }
          const stno = scanStnoComplete(stnoInputOf(i) && stnoInputOf(i).value);
          if (!stno) {
            role[i] = "solo";
            return;
          }
          if (seen.has(stno)) role[i] = "follow";
          else {
            seen.set(stno, i);
            let n = 0;
            pages.forEach((o, j) => {
              if (!scanRowIsWritten(o)) return;
              if (scanStnoComplete(stnoInputOf(j) && stnoInputOf(j).value) === stno) n += 1;
            });
            role[i] = n >= 2 ? "lead" : "solo";
          }
        });
        pages.forEach((r, i) => {
          const host = box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-markhost');
          if (!host) return;
          const mode = role[i] || "none";
          if (mode === "none") {
            host.innerHTML = "";
            host.setAttribute("data-mode", "none");
            return;
          }
          if (mode === "follow") {
            host.innerHTML = scanMarkFollowHtml(scanScoreFilled(r), max);
            host.setAttribute("data-mode", "follow");
            return;
          }
          const active = document.activeElement;
          const markInp = host.querySelector(".stno-review-mark");
          if (markInp && active === markInp) {
            host.setAttribute("data-mode", mode);
            markInp.max = String(max);
            return;
          }
          const want = scanScoreFilled(r);
          const shown = markInp ? parseScanMarkInput(markInp.value, max) : null;
          if (markInp && host.getAttribute("data-mode") === mode && shown === want) {
            markInp.max = String(max);
            return;
          }
          host.innerHTML = scanMarkInputHtml(r, max);
          host.setAttribute("data-mode", mode);
        });
      };
      const regroupMarks = () => {
        if (!showWrittenMarks) return currentMax();
        const max = currentMax();
        pages.forEach((r, i) => {
          if (!scanRowIsWritten(r)) return;
          const markInp = box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-mark');
          if (!markInp) return;
          pullScanMarkInput(r, markInp.value, max);
        });
        const groups = new Map();
        pages.forEach((r, i) => {
          if (!scanRowIsWritten(r)) return;
          const stno = scanStnoComplete(stnoInputOf(i) && stnoInputOf(i).value);
          if (!stno) return;
          if (!groups.has(stno)) groups.set(stno, []);
          groups.get(stno).push({ r, i });
        });
        groups.forEach((group) => {
          if (group.length < 2) return;
          const chosen = chooseSharedScanScore(group);
          writeSharedScanScore(group, chosen.score, max, chosen.at);
        });
        paintMarkHosts(max);
        return max;
      };
      const paintScanSuggest = (menu, query) => {
        const suggest = menu && menu.querySelector(".stno-review-suggest");
        if (!suggest) return;
        const q = String(query || "").trim();
        const list = q ? pool.filter((s) => studentMatchesQuery(s, q)) : pool.slice();
        const cap = q ? 30 : 60;
        const shown = list.slice(0, cap);
        if (!shown.length) {
          suggest.innerHTML = '<p class="hint">' + (pool.length
            ? t("找不到學生。", "No matching student.")
            : t("這份作業還沒有名單。仍可直接填學號。", "No class list for this assignment yet. You can still type the class no.")) + "</p>";
          return;
        }
        suggest.innerHTML = shown.map((s) =>
          '<button type="button" data-scan-pick="' + escapeHtml(s.stno) + '">' + escapeHtml(studentPickLabel(s)) + "</button>"
        ).join("") + (list.length > shown.length
          ? '<p class="hint">' + t("還有更多，請再輸入學號或姓名。", "More students — type a class no. or name.") + "</p>"
          : "");
      };
      const closeScanMenus = () => {
        box.querySelectorAll(".stno-review-menu").forEach((menu) => { menu.hidden = true; });
      };
      const previousFilledStno = (index) => {
        for (let j = index - 1; j >= 0; j--) {
          const typed = scanStnoComplete(stnoInputOf(j) && stnoInputOf(j).value);
          if (typed) return typed;
          const earlier = pages[j];
          const stored = earlier && earlier.stnoOk ? scanStnoComplete(earlier.stno) : "";
          if (stored) return stored;
        }
        const self = pages[index];
        return self ? scanStnoComplete(self.prevStno) : "";
      };
      const applyScanPick = (index, stno) => {
        const want = scanStnoComplete(stno);
        const item = box.querySelector('.stno-review-item[data-stno-i="' + index + '"]');
        const inp = item && item.querySelector(".stno-review-in");
        const r = pages[index];
        if (!want || !inp || !r) return;
        inp.value = want;
        r.stno = want;
        r.stnoOk = true;
        r.stnoRejected = false;
        if (!Array.isArray(r.flags)) r.flags = [];
        if (r.flags.indexOf("stno-teacher") < 0) r.flags.push("stno-teacher");
        paintName(inp);
        closeScanMenus();
        regroupMarks();
      };
      box.querySelectorAll(".stno-review-in").forEach((inp) => paintName(inp));
      box.oninput = (e) => {
        const tEl = e.target;
        if (!tEl || !tEl.classList) return;
        if (tEl.classList.contains("stno-review-in")) {
          paintName(tEl);
          regroupMarks();
          return;
        }
        if (tEl.classList.contains("stno-review-find")) {
          const menu = tEl.closest(".stno-review-menu");
          paintScanSuggest(menu, tEl.value);
          return;
        }
        if (tEl.classList.contains("stno-review-mark")) {
          const item = tEl.closest(".stno-review-item");
          const index = item ? Number(item.getAttribute("data-stno-i")) : -1;
          const r = pages[index];
          if (!r) return;
          const max = currentMax();
          pullScanMarkInput(r, tEl.value, max);
          copyMarkToSameStudent(index, max);
        }
      };
      box.onkeydown = (e) => {
        if (!e.target || !e.target.classList || !e.target.classList.contains("stno-review-find")) return;
        if (e.key === "Escape") {
          const menu = e.target.closest(".stno-review-menu");
          if (menu) menu.hidden = true;
          return;
        }
        if (e.key !== "Enter") return;
        e.preventDefault();
        const menu = e.target.closest(".stno-review-menu");
        const first = menu && menu.querySelector("[data-scan-pick]");
        const item = e.target.closest(".stno-review-item");
        if (!first || !item) return;
        applyScanPick(Number(item.getAttribute("data-stno-i")), first.getAttribute("data-scan-pick"));
      };
      box.onclick = (e) => {
        const choice = e.target.closest && e.target.closest("[data-scan-pick]");
        if (choice) {
          const item = choice.closest(".stno-review-item");
          if (!item) return;
          applyScanPick(Number(item.getAttribute("data-stno-i")), choice.getAttribute("data-scan-pick"));
          return;
        }
        const sameBtn = e.target.closest && e.target.closest(".stno-review-same");
        if (sameBtn) {
          const item = sameBtn.closest(".stno-review-item");
          const index = item ? Number(item.getAttribute("data-stno-i")) : -1;
          const prev = previousFilledStno(index);
          if (!prev) {
            status(t("上面還沒有可套用的學號。", "No class no. above to copy."), true);
            return;
          }
          applyScanPick(index, prev);
          return;
        }
        const pickBtn = e.target.closest && e.target.closest(".stno-review-pick-btn");
        if (pickBtn) {
          const pick = pickBtn.closest(".stno-review-pick");
          const menu = pick && pick.querySelector(".stno-review-menu");
          if (!menu) return;
          const willOpen = menu.hidden;
          closeScanMenus();
          if (willOpen) {
            menu.hidden = false;
            const find = menu.querySelector(".stno-review-find");
            if (find && !find.value) paintScanSuggest(menu, "");
            if (find) find.focus();
          }
          return;
        }
        if (!(e.target.closest && e.target.closest(".stno-review-pick"))) closeScanMenus();
      };
      box.querySelectorAll("img[data-stno-url], img[src]").forEach((img) => {
        img.onclick = () => {
          if (img.src) window.open(img.src, "_blank", "noopener");
        };
      });
      const maxInp = box.querySelector("#stno-review-max");
      const syncMaxLabels = () => {
        const max = currentMax();
        box.querySelectorAll(".stno-review-max-lab").forEach((lab) => {
          lab.textContent = "/ " + fmtMark(max);
        });
        box.querySelectorAll(".stno-review-mark").forEach((inp) => {
          inp.max = String(max);
          const n = Number(inp.value);
          if (inp.value !== "" && Number.isFinite(n) && n > max) inp.value = String(max);
        });
        return max;
      };
      if (maxInp) {
        maxInp.oninput = () => syncMaxLabels();
        maxInp.onchange = () => syncMaxLabels();
      }
      const apply = (fileFilled) => {
        const max = showWrittenMarks ? syncMaxLabels() : 0;
        if (fileFilled && showWrittenMarks && assignment) {
          if (applyAssignmentWrittenMax(assignment, max)) assignment._scanMaxDirty = true;
          pages.forEach((r, i) => {
            if (!scanRowIsWritten(r)) return;
            const markInp = box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-mark');
            if (!markInp) return;
            const changed = pullScanMarkInput(r, markInp.value, max);
            if (!changed && scanScoreFilled(r) != null) r.writtenMax = max;
          });
        }
        pages.forEach((r, i) => {
          const inp = box.querySelector('.stno-review-item[data-stno-i="' + i + '"] .stno-review-in');
          const v = fileFilled && inp ? scanDigits(inp.value) : "";
          if (/^\d{4}$/.test(v)) {
            const typed = String(r.stno || "") !== v;
            r.stno = v;
            r.stnoOk = true;
            r.stnoRejected = false;
            if (typed && Array.isArray(r.flags) && r.flags.indexOf("stno-teacher") < 0) r.flags.push("stno-teacher");
            if (assignment && teacherHwMismatch(r, assignment)) r.hwOverride = true;
          } else {
            r.stno = "";
            r.stnoOk = false;
            r.stnoRejected = true;
          }
        });
        if (fileFilled && showWrittenMarks) {
          const groups = new Map();
          pages.forEach((r, i) => {
            if (!scanRowIsWritten(r) || !r.stnoOk) return;
            const key = String(r.stno);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ r, i });
          });
          groups.forEach((group) => {
            if (group.length < 2) return;
            const leader = group[0].r;
            writeSharedScanScore(group, scanScoreFilled(leader), max, Number(leader.writtenScoreSetAt) || 0);
          });
        }
        done(fileFilled);
      };
      if ($("stno-review-ok")) $("stno-review-ok").onclick = () => apply(true);
      if ($("stno-review-skip")) $("stno-review-skip").onclick = () => apply(false);
    });
  }

  function markTeacherContinuationHints(rows) {
    let last = "";
    let lastSrc = "";
    (rows || []).forEach((r) => {
      if (!r || !r.ok) return;
      const src = String(r.sourceName || r.file || "");
      if (src !== lastSrc) {
        last = "";
        lastSrc = src;
      }
      if (r.kind && r.kind !== "written") {
        last = "";
        return;
      }
      if (r.stnoOk && r.stno) {
        last = r.stno;
        r.prevStno = "";
        return;
      }
      r.stno = "";
      r.stnoOk = false;
      if (last) r.prevStno = last;
    });
  }

  async function applyTeacherMissingStno(rows, assignment) {
    if (getRole() !== "teacher") return true;
    markTeacherContinuationHints(rows);
    return reviewTeacherScanBatch(rows, assignment);
  }

  function teacherStnoFailMsg(r) {
    return teacherFileLabel(r) + " — " + t("未能讀到學號，沒有入帳，以免發錯學生。", "Could not read the class no.; not filed, so it is not given to the wrong student.");
  }

  function teacherReturnHint(assignment, saved) {
    if (!saved) return "";
    if (asgScriptsReturned(assignment)) {
      return t(" 已發還，學生重新整理後可看已改卷。", " Already returned; students will see the marked scripts after refresh.");
    }
    return t(" 再按「發還已改卷」學生才看得到。", " Tap Return marked scripts so students can see them.");
  }

  async function processReturnScriptFiles(fileList) {
    returnUploadBusy = true;
    try {
      await processMcFiles(fileList, "teacher-scan");
    } finally {
      returnUploadBusy = false;
    }
  }

  async function processTeacherWrittenFiles(fileList) {
    const assignment = selectedAssignment("t-asg");
    if (!assignment) {
      status(t("請先選一份作業。", "Choose an assignment first."), true);
      return;
    }
    if (!asgHasWritten(assignment)) {
      status(t("這份作業沒有長題。請先在「作業與答案」勾選長題並儲存，再上載作答紙。", "This assignment has no written work. Turn on written questions under Assignment & Key, save, then upload."), true);
      return;
    }
    const incoming = [...(fileList || [])];
    const files = incoming.filter(isSheetFile);
    if (!files.length) {
      status(t("請上載 PNG、JPG、相片或 PDF。", "Please upload a PNG, JPG, photo, or PDF."), true);
      return;
    }
    if (files.some((f) => f.size > FILE_MAX)) {
      status(t("每檔最多 100MB。請縮小後再上載。", "Each file can be up to 100MB. Please shrink it and upload again."), true);
      return;
    }
    lastAssignmentId = assignment.id;
    status(t("正在讀取作答紙…", "Reading written sheets…"));
    const rows = [];
    for (let f = 0; f < files.length; f++) {
      const file = files[f];
      let canvases;
      try {
        canvases = await fileToCanvases(file);
      } catch {
        rows.push({
          ok: false,
          kind: "written",
          file: file.name,
          fileBlob: file,
          assignmentId: assignment.id,
          message: t("無法開啟此 PNG／相片／PDF。請另存成 PNG 或 JPG 再試。", "Could not open this PNG / photo / PDF. Save as PNG or JPG and try again.")
        });
        continue;
      }
      if (!canvases.length) {
        rows.push({
          ok: false,
          kind: "written",
          file: file.name,
          fileBlob: file,
          assignmentId: assignment.id,
          message: t("此 PDF 沒有可讀的頁。", "This PDF has no readable pages.")
        });
        continue;
      }
      for (let p = 0; p < canvases.length; p++) {
        status(t("正在讀取作答紙… ", "Reading written sheets… ") + (f + 1) + "/" + files.length + " · p." + (p + 1) + "/" + canvases.length);
        const read = readSheetAuto(canvases[p], { n: assignment.n, forceKind: "written" }) || {};
        const pageFile = canvases.length > 1
          ? (await canvasToPageFile(canvases[p], file.name, p + 1, canvases.length) || file)
          : file;
        rows.push({
          ok: true,
          kind: "written",
          sourceName: file.name,
          file: pageFile.name || (file.name + (canvases.length > 1 ? " p." + (p + 1) : "")),
          fileBlob: pageFile,
          assignmentId: assignment.id,
          stno: read.stnoOk ? read.stno : "",
          stnoOk: !!read.stnoOk,
          stnoGuess: String(read.stno || ""),
          stnoLabel: read.stnoLabel || "",
          preview: read.preview || canvases[p],
          hwCode: read.hwOk ? read.hwCode : "",
          hwOk: !!read.hwOk,
          writtenOk: !!read.writtenOk,
          writtenScore: read.writtenOk ? read.writtenScore : null,
          writtenItems: Array.isArray(read.writtenItems) ? read.writtenItems : [],
          sheetOk: !!read.ok,
          flags: Array.isArray(read.flags) ? read.flags.slice() : []
        });
      }
    }
    lastReview = rows;
    const fileOk = await applyTeacherMissingStno(rows, assignment);
    if (!fileOk) {
      status(t("已取消，沒有入帳。", "Cancelled. Nothing was filed."));
      return;
    }
    await persistScanWrittenMax(assignment);
    await applyTeacherHwOverride(rows, assignment);
    await commitWritten(rows, assignment, files, []);
    renderApp();
  }

  async function processMcFiles(fileList, source) {
    const assignment = getRole() === "teacher" ? selectedAssignment("t-asg") : selectedAssignment("s-asg");
    if (!assignment) {
      studentNotice(t("請先選一份作業。", "Choose an assignment first."), true);
      return;
    }
    lastAssignmentId = assignment.id;
    if (getRole() === "student" && studentMcFrozen(assignment)) {
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    if (getRole() === "student" && !(await confirmLateStudentSubmit(assignment))) return;
    const incoming = [...fileList];
    if (!incoming.length) return;
    const files = incoming.filter(isSheetFile);
    if (!files.length) {
      studentNotice(t("請上載 PNG、JPG、相片或 PDF。", "Please upload a PNG, JPG, photo, or PDF."), true);
      return;
    }
    if (files.some((f) => f.size > FILE_MAX)) {
      studentNotice(t("每檔最多 100MB。請縮小後再上載。", "Each file can be up to 100MB. Please shrink it and upload again."), true);
      return;
    }
    if (getRole() === "student") {
      if (files.length > STUDENT_ORIG_FILE_MAX) {
        studentNotice(studentMaxFilesText(), true);
        return;
      }
      for (let i = 0; i < files.length; i++) {
        if (!isPdfFile(files[i])) continue;
        const pages = await pdfNumPages(files[i]);
        if (pages > STUDENT_ORIG_FILE_MAX) {
          studentNotice(studentMaxFilesText(), true);
          return;
        }
      }
      if (source === "student-upload" || source === "written") {
        clearStudentPending(source === "written" ? "written" : "mc");
      }
    }
    if (!asgHasMc(assignment)) {
      if (getRole() === "teacher") {
        await processTeacherWrittenFiles(files);
        return;
      }
      source = "written";
    }
    const originals = await saveStudentOriginals(assignment, files, source);
    if (getRole() === "student" && originals.some((o) => o && o.rec && o.rec.fileError === "too-many-files")) {
      studentNotice(studentMaxFilesText(), true);
    }
    if (!asgHasMc(assignment)) {
      const me = getSession();
      const stno = getRole() === "student" && me ? me.stno : "";
      const rows = files.map((file) => ({
        ok: true,
        kind: "written",
        file: file.name,
        fileBlob: file,
        assignmentId: assignment.id,
        stno,
        stnoOk: !!stno,
        stnoLabel: "",
        hwCode: "",
        hwOk: false,
        writtenOk: false,
        writtenScore: null,
        writtenItems: [],
        flags: []
      }));
      lastReview = rows;
      await commitWritten(rows, assignment, files, originals);
      renderApp();
      return;
    }
    status(t("正在辨識…", "Reading…"));
    const rows = [];
    for (let f = 0; f < files.length; f++) {
      let canvases;
      try {
        canvases = await fileToCanvases(files[f]);
      } catch (err) {
        rows.push({ ok: false, file: files[f].name, message: t("無法開啟此 PNG／相片／PDF。請另存成 PNG 或 JPG 再試。", "Could not open this PNG / photo / PDF. Save as PNG or JPG and try again.") });
        continue;
      }
      for (let p = 0; p < canvases.length; p++) {
        status(t("正在辨識… ", "Reading… ") + (f + 1) + "/" + files.length + " · p." + (p + 1));
        const forceKind = source === "written" ? "written" : undefined;
        const read = readSheetAuto(canvases[p], { n: assignment.n, forceKind });
        read.sourceName = files[f].name;
        read.file = files[f].name + (canvases.length > 1 ? " p." + (p + 1) : "");
        if (getRole() === "teacher" && canvases.length > 1) {
          read.fileBlob = await canvasToPageFile(canvases[p], files[f].name, p + 1, canvases.length) || files[f];
          if (read.fileBlob && read.fileBlob.name) read.file = read.fileBlob.name;
        } else {
          read.fileBlob = files[f];
        }
        read.assignmentId = assignment.id;
        const stored = originalForFile(originals, files[f]);
        if (stored) {
          read.fileUrl = fileHref(stored);
          read.storedFileId = stored.id;
        }
        if (read.kind === "written" && p > 0) {
          read.writtenOk = false;
          read.writtenScore = null;
        }
        read.sheetOk = !!read.ok;
        rows.push(read);
      }
    }
    lastReview = rows;
    const fileOk = await applyTeacherMissingStno(rows, assignment);
    if (!fileOk) {
      status(t("已取消，沒有入帳。", "Cancelled. Nothing was filed."));
      return;
    }
    await persistScanWrittenMax(assignment);
    await applyTeacherHwOverride(rows, assignment);
    const writtenRows = rows.filter((r) => r.ok && r.kind === "written");
    const mcRows = rows.filter((r) => r.ok && r.kind !== "written");
    const failedRows = rows.filter((r) => !r.ok);
    if (writtenRows.length) await commitWritten(writtenRows.concat(mcRows.length ? [] : failedRows), assignment, files, originals);
    if (mcRows.length && source !== "written") await commitMc(mcRows.concat(failedRows), assignment, source, originals);
    if (!writtenRows.length && !mcRows.length) {
      if (source === "written") await commitWritten(rows, assignment, files, originals);
      else await commitMc(rows, assignment, source, originals);
    }
    renderApp();
  }

  async function commitMc(rows, assignment, source, originals) {
    if (!asgHasMc(assignment)) return;
    if (getRole() === "student" && studentMcFrozen(assignment)) {
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    const me = getSession();
    const created = [];
    const pending = [];
    const messages = [];
    let saved = 0, failed = 0;
    for (let ri = 0; ri < rows.length; ri++) {
      const r = rows[ri];
      if (!r.ok) {
        failed += 1;
        const msg = r.message || t("未能讀取答題紙。", "Could not read the sheet.");
        messages.push(getRole() === "teacher" ? teacherFileLabel(r) + " — " + msg : msg);
        continue;
      }
      if (r.kind === "written") continue;
      r.assignmentId = assignment.id;
      lastAssignmentId = assignment.id;
      let stno = r.stnoOk ? r.stno : "";
      if (getRole() === "student") {
        if (!me) {
          r.ok = false;
          failed += 1;
          messages.push(t("請先登入帳戶。", "Please sign in first."));
          continue;
        }
        if (!stno) {
          stno = me.stno;
          r.stno = stno;
          r.stnoOk = true;
          if (Array.isArray(r.flags)) r.flags.push("stno-account");
        }
        if (stno !== me.stno) {
          r.ok = false;
          failed += 1;
          messages.push(stnoMismatchMsg(stno, me.stno));
          continue;
        }
      } else if (!stno) {
        r.needStno = true;
        failed += 1;
        continue;
      }
      const hwErr = getRole() === "teacher" ? teacherHwClash(r, assignment) : "";
      if (hwErr) {
        failed += 1;
        messages.push(hwErr);
        continue;
      }
      const g = gradeAnswers(r.answers, assignment.key, mcMarkList(assignment));
      const sub = {
        id: uid(),
        assignmentId: assignment.id,
        stno,
        hwCode: r.hwOk ? r.hwCode : "",
        name: (getRole() === "student" && me && me.name) ? me.name : (lookupName(stno) || r.name || ""),
        answers: r.answers,
        score: g.score,
        max: g.max,
        flags: r.flags,
        source: source || "scan",
        fileName: r.file || "",
        at: new Date().toISOString(),
        late: getRole() === "student" && asgDeadlinePassed(assignment)
      };
      if (source !== "web") attachStoredOriginal(sub, r, originals);
      pending.push({ sub, row: r });
    }
    const uploadBatchId = (function () {
      for (let i = 0; i < (originals || []).length; i++) {
        const rec = originals[i] && originals[i].rec;
        if (rec && rec.batchId) return String(rec.batchId);
      }
      return uid();
    })();
    const byStno = new Map();
    pending.forEach((item) => {
      const key = String(item.sub.stno || "");
      if (!byStno.has(key)) byStno.set(key, []);
      byStno.get(key).push(item);
    });
    for (const items of byStno.values()) {
      const best = pickBestMcSub(items.map((item) => item.sub), assignment) || items[items.length - 1].sub;
      const bestItem = items.find((item) => item.sub.id === best.id) || items[items.length - 1];
      const sub = bestItem.sub;
      const r = bestItem.row;
      if (source !== "web") {
        if (!sub.batchId) sub.batchId = uploadBatchId;
        const ids = [];
        (originals || []).forEach((o) => {
          if (o && o.rec && o.rec.id && String(o.rec.stno) === String(sub.stno)) ids.push(o.rec.id);
        });
        items.forEach((item) => {
          if (item.sub.fileId && ids.indexOf(item.sub.fileId) < 0) ids.push(item.sub.fileId);
        });
        if (ids.length) sub.fileIds = ids;
        if (!cloudFileHref(fileHref(sub)) && r.fileBlob) {
          await persistSubmissionFile(sub, r.fileBlob);
          if (cloudFileHref(fileHref(sub))) {
            upsertFileMeta(state, {
              id: sub.id,
              assignmentId: assignment.id,
              stno: sub.stno,
              fileName: sub.fileName,
              fileUrl: fileHref(sub),
              url: fileHref(sub),
              source: sub.source,
              kind: "mc",
              batchId: sub.batchId || "",
              at: sub.at,
              late: !!sub.late
            });
          }
        }
        if (getRole() === "teacher") {
          const seen = new Set();
          if (r.fileBlob) seen.add(r.fileBlob);
          for (let ei = 0; ei < items.length; ei++) {
            const extra = items[ei].row && items[ei].row.fileBlob;
            if (!extra || seen.has(extra)) continue;
            seen.add(extra);
            const rec = {
              id: uid(),
              assignmentId: assignment.id,
              stno: sub.stno,
              fileName: extra.name || items[ei].row.file || "mc.png",
              mime: mimeOfFile(extra),
              source: sub.source,
              kind: "mc",
              batchId: sub.batchId || uploadBatchId,
              at: sub.at,
              late: !!sub.late
            };
            await persistSubmissionFile(rec, extra);
            if (cloudFileHref(fileHref(rec))) upsertFileMeta(state, rec);
            if (rec.id && (!sub.fileIds || sub.fileIds.indexOf(rec.id) < 0)) {
              sub.fileIds = (sub.fileIds || []).concat([rec.id]);
            }
          }
        }
      }
      upsertMc(state, sub);
      created.push(sub);
      saved += 1;
    }
    if (!created.length) {
      if (getRole() === "student" && originals && originals.length) {
        studentNotice(studentOriginalStatus(messages, originals), true);
        return;
      }
      studentNotice(messages.join(" ") || t("沒有可提交的答卷。", "Nothing to submit."), true);
      return;
    }
    saveState(state);
    const remote = await pushRemote("submitMcBatch", {
      assignmentId: assignment.id,
      submissions: getRole() === "student" ? created : state.mcSubmissions.filter((s) => s.assignmentId === assignment.id)
    });
    if (remote && remote.error === "stno-mismatch") {
      studentNotice(stnoMismatchMsg(remote.got, remote.expected), true);
      return;
    }
    if (remote && (remote.error === "locked" || remote.error === "paper-only" || remote.error === "answers-published")) {
      if (getRole() === "student" && assignment) {
        if (remote.error === "locked") assignment.open = false;
        if (remote.error === "paper-only") assignment.paperOnly = true;
        created.forEach((sub) => {
          state.mcSubmissions = (state.mcSubmissions || []).filter((s) => s.id !== sub.id);
        });
        saveState(state);
      }
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    syncNote = remote && remote.ok ? t("已同步到雲端。", "Synced.") : t("本機已儲存（雲端未接上時，成績留在這部電腦）。", "Saved on this device. Cloud sync is off until Blob storage is connected.");
    if (getRole() === "student") {
      const origWarn = originals && originals.some((o) => o && o.rec && !cloudFileHref(fileHref(o.rec)))
        ? " " + studentOriginalMissingText()
        : "";
      const extra = ((messages.length ? messages.join(" ") + " " : "") + origWarn).trim();
      const lateNote = created.some((s) => s && s.late) ? t(" 已標為遲交。", " Marked late.") : "";
      if (!(remote && remote.ok)) studentNotice((studentCloudFailText() + (extra ? " " + extra : "")).trim(), true);
      else studentNotice((studentSubmitOkText(source) + lateNote + (extra ? " " + extra : "")).trim(), !!extra);
    } else {
      const skippedStno = rows.filter((r) => r && r.ok && r.kind !== "written" && !r.stnoOk).length;
      const detail = messages.length ? " " + messages.join(" ") : "";
      status(
        t("完成：讀到 ", "Done: read ") + saved + t(" 份。", " script(s).") +
        (failed ? t(" 未能入帳 ", " Not filed ") + failed + t(" 頁。", " page(s).") : "") +
        (skippedStno ? t(" 其中 ", " ") + skippedStno + t(" 頁未填學號，沒有入帳。", " page(s) had no class no. and were not filed.") : "") +
        (returnUploadBusy ? teacherReturnHint(assignment, saved) : "") +
        detail,
        !!(failed && !saved) || !!messages.length || !!skippedStno
      );
    }
  }

  async function commitWritten(rows, assignment, files, originals) {
    if (getRole() === "student" && !asgStudentSubmit(assignment)) {
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    const me = getSession();
    const created = [];
    const messages = [];
    const uploadBatchId = uid();
    const batchAt = new Date().toISOString();
    let saved = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.ok) {
        const msg = r.message || t("未能讀取答題紙。", "Could not read the sheet.");
        messages.push(getRole() === "teacher" ? teacherFileLabel(r) + " — " + msg : msg);
        continue;
      }
      if (r.kind === "mc" && getRole() === "teacher") continue;
      if (getRole() === "student") {
        if (!me) {
          messages.push(t("請先登入帳戶。", "Please sign in first."));
          continue;
        }
        if (r.stnoOk && r.stno !== me.stno) {
          messages.push(stnoMismatchMsg(r.stno, me.stno));
          continue;
        }
        if (!r.stnoOk) {
          r.stno = me.stno;
          r.stnoOk = true;
          if (Array.isArray(r.flags)) r.flags.push("stno-account");
        }
      } else if (!r.stnoOk) {
        continue;
      }
      const hwErr = getRole() === "teacher" ? teacherHwClash(r, assignment) : "";
      if (hwErr) {
        messages.push(hwErr);
        continue;
      }
      const sub = {
        id: uid(),
        assignmentId: assignment.id,
        stno: r.stno,
        hwCode: r.hwOk ? r.hwCode : "",
        name: (getRole() === "student" && me && me.name) ? me.name : (lookupName(r.stno) || ""),
        fileName: r.file || "",
        kind: "pdf",
        source: getRole() === "student" ? "student-upload" : "teacher-scan",
        batchId: getRole() === "teacher" ? uploadBatchId : "",
        writtenScore: getRole() === "teacher" && r.writtenOk ? r.writtenScore : null,
        writtenItems: Array.isArray(r.writtenItems) ? r.writtenItems : [],
        at: getRole() === "teacher" ? batchAt : new Date().toISOString(),
        late: getRole() === "student" && asgDeadlinePassed(assignment)
      };
      const blob = r.fileBlob || (files && files[Math.min(i, files.length - 1)]);
      attachStoredOriginal(sub, r, originals);
      if (blob) {
        try { await idbPut("pdf:" + sub.id, blob); } catch {}
        if (!cloudFileHref(fileHref(sub))) {
          await persistSubmissionFile(sub, blob);
        }
        if (getRole() === "teacher" || cloudFileHref(fileHref(sub))) {
          upsertFileMeta(state, {
            id: sub.id,
            assignmentId: assignment.id,
            stno: sub.stno,
            fileName: sub.fileName,
            fileUrl: fileHref(sub),
            url: fileHref(sub),
            hwCode: sub.hwCode || "",
            source: sub.source,
            kind: "written",
            batchId: sub.batchId || "",
            at: sub.at,
            late: !!sub.late
          });
        }
      }
      upsertPdf(state, sub);
      created.push(sub);
      saved += 1;
    }
    if (getRole() === "teacher") {
      const seen = new Set();
      const max = writtenMaxOf(assignment);
      rows.forEach((r) => {
        if (!r || !r.ok || !r.stnoOk || !r.writtenOk || r.writtenScore == null) return;
        const stno = String(r.stno);
        if (seen.has(stno)) return;
        seen.add(stno);
        const prev = latestWritten(assignment.id, stno);
        upsertWritten(state, {
          id: (prev && prev.id) || uid(),
          assignmentId: assignment.id,
          stno,
          score: r.writtenScore,
          max: Number(r.writtenMax) || max,
          items: Array.isArray(r.writtenItems) ? r.writtenItems : [],
          source: "scan",
          at: new Date().toISOString()
        });
      });
    }
    if (!created.length) {
      if (getRole() === "student" && originals && originals.length) {
        studentNotice(studentOriginalStatus(messages, originals), true);
        return;
      }
      studentNotice(messages.join(" ") || t("沒有可提交的答卷。", "Nothing to submit."), true);
      return;
    }
    saveState(state);
    const remote = await pushRemote("submitPdfBatch", { assignmentId: assignment.id, submissions: getRole() === "student" ? created : state.pdfSubmissions.filter((s) => s.assignmentId === assignment.id) });
    if (remote && remote.error === "stno-mismatch") {
      studentNotice(stnoMismatchMsg(remote.got, remote.expected), true);
      return;
    }
    if (remote && (remote.error === "locked" || remote.error === "paper-only")) {
      if (getRole() === "student" && assignment) {
        if (remote.error === "locked") assignment.open = false;
        if (remote.error === "paper-only") assignment.paperOnly = true;
        created.forEach((sub) => {
          state.pdfSubmissions = (state.pdfSubmissions || []).filter((s) => s.id !== sub.id);
        });
        saveState(state);
      }
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    if (getRole() === "teacher") {
      await pushRemote("saveWrittenScores", { assignmentId: assignment.id, scores: (state.writtenScores || []).filter((s) => s.assignmentId === assignment.id) });
    }
    const scored = rows.filter((r) => r.ok && r.writtenOk).length;
    const origWarn = getRole() === "student" && originals && originals.some((o) => o && o.rec && !cloudFileHref(fileHref(o.rec)))
      ? " " + studentOriginalMissingText()
      : "";
    if (getRole() === "student") {
      const extra = ((messages.length ? messages.join(" ") + " " : "") + origWarn).trim();
      const lateNote = created.some((s) => s && s.late) ? t(" 已標為遲交。", " Marked late.") : "";
      if (!(remote && remote.ok)) studentNotice((studentCloudFailText() + (extra ? " " + extra : "")).trim(), true);
      else studentNotice((studentSubmitOkText("student-upload") + lateNote + (extra ? " " + extra : "")).trim(), !!extra);
    } else {
      const skippedStno = rows.filter((r) => r && r.ok && !r.stnoOk).length;
      status(
        (messages.length ? messages.join(" ") + " " : "") +
        t("已收作答紙 ", "Collected written scripts: ") + saved + t(" 份。", ".") +
        (scored ? t(" 讀到長題分 ", " Read written marks for ") + scored + t(" 份。", ".") : t(" 未讀到分數圓圈者可在成績頁手輸入。", " Scripts without score bubbles can be typed on Results.")) +
        (skippedStno ? t(" 另有 ", " ") + skippedStno + t(" 頁未填學號，沒有入帳。", " page(s) had no class no. and were not filed.") : "") +
        (returnUploadBusy ? teacherReturnHint(assignment, saved) : "") +
        origWarn,
        !!messages.length || !!origWarn || !!skippedStno
      );
    }
  }

  function analysisOf(assignment) {
    const rows = countedMcRows(assignment);
    const n = assignment.n;
    const key = assignment.key || [];
    const stats = [];
    for (let q = 0; q < n; q++) {
      const k = key[q];
      const counts = { A: 0, B: 0, C: 0, D: 0, blank: 0, star: 0 };
      let correct = 0;
      rows.forEach((s) => {
        const a = s.answers[q];
        if (!a) counts.blank += 1;
        else if (a === "*") counts.star += 1;
        else if (counts[a] != null) counts[a] += 1;
        if (k && k !== "-" && a === k) correct += 1;
      });
      const total = rows.length;
      stats.push({ q: q + 1, key: k || "", counts, correct, total, pct: total ? Math.round(1000 * correct / total) / 10 : 0 });
    }
    return { rows, stats };
  }

  function sharePct(n, total) {
    if (!total) return "0%";
    return (Math.round(1000 * n / total) / 10) + "%";
  }

  function optionShareHtml(st) {
    const total = st.total || 0;
    const bits = ["A", "B", "C", "D"].map((opt) => {
      const n = st.counts[opt] || 0;
      return '<span class="opt-share' + (st.key === opt ? " key" : "") + '">' + opt + " " + sharePct(n, total) + "</span>";
    });
    bits.push('<span class="opt-share">' + t("空", "blank") + " " + sharePct(st.counts.blank || 0, total) + "</span>");
    if (st.counts.star) bits.push('<span class="opt-share">* ' + sharePct(st.counts.star, total) + "</span>");
    return '<div class="opt-shares">' + bits.join("") + "</div>";
  }

  function scoreRoster(asg) {
    const marks = mcMarkList(asg);
    const mcMap = new Map();
    countedMcRows(asg).forEach((s) => mcMap.set(s.stno, s));
    const wrMap = new Map();
    if (asgHasWritten(asg)) latestWritten(asg.id).forEach((s) => wrMap.set(s.stno, s));
    const pdfMap = new Map();
    latestByStudent(state.pdfSubmissions.filter((s) => s.assignmentId === asg.id), asg.id, false).forEach((s) => pdfMap.set(s.stno, s));
    const fileStnos = [];
    (state.files || []).forEach((f) => {
      if (f && f.assignmentId === asg.id && f.stno) fileStnos.push(String(f.stno));
    });
    const ids = new Set([...mcMap.keys(), ...wrMap.keys(), ...pdfMap.keys(), ...fileStnos]);
    officialRowsForAssignment(asg).forEach((row) => {
      if (row && row.stno) ids.add(String(row.stno));
    });
    return [...ids].sort().map((stno) => {
      const mc = mcMap.get(stno);
      const wr = wrMap.get(stno);
      const pdf = pdfMap.get(stno);
      const firstFile = (state.files || []).find((f) => f && f.assignmentId === asg.id && String(f.stno) === String(stno));
      const absent = !mc && !wr && !pdf && !firstFile;
      const g = mc ? gradeAnswers(mc.answers, asg.key, marks) : { score: null, max: 0 };
      const tries = groupMcTries(asg, stno);
      const wMax = writtenMaxOf(asg);
      const wScore = wr && wr.score != null && wr.score !== "" ? Number(wr.score) : null;
      const mcScore = g.score;
      const mcMax = g.max || 0;
      const hasW = asgHasWritten(asg);
      const total = absent ? null : (mcScore || 0) + (hasW && wScore != null ? wScore : 0);
      const totalMax = mcMax + (hasW ? wMax : 0);
      return {
        stno,
        name: lookupName(stno) || (mc && mc.name) || (pdf && pdf.name) || "",
        hwCode: (mc && mc.hwCode) || (pdf && pdf.hwCode) || "",
        source: (mc && mc.source) || (pdf && pdf.source) || (wr && wr.source) || (firstFile && firstFile.source) || "",
        teacherCorrected: !!(mc && mc.teacherCorrected),
        answers: mc ? mc.answers : [],
        id: mc && mc.id,
        tries,
        mcScore,
        mcMax,
        wScore,
        wMax,
        total,
        totalMax,
        absent,
        complete: !absent && (!hasW || wScore != null),
        late: !!(mc && mc.late) || !!(pdf && pdf.late) || !!(firstFile && firstFile.late)
      };
    });
  }

  function officialRows() {
    return Array.isArray(state && state.classLists) ? state.classLists : [];
  }

  function classListVisible(row) {
    if (!row) return false;
    if (canManageStudents()) return true;
    return teacherMayTeachPair(row.form, row.subject);
  }

  function officialRowsForAssignment(asg) {
    if (!asg) return [];
    const form = normalizeForm(asg.form);
    const subject = normalizeSubjectId(asg.subject);
    if (!form || !subject) return [];
    return officialRows().filter((row) => row && classListVisible(row) && row.form === form && row.subject === subject);
  }

  function studentScoreRank(s, asg) {
    if (!s || s.absent || asgSubmissionOnly(asg)) return null;
    const hasMc = asgHasMc(asg);
    const hasW = asgHasWritten(asg);
    if (hasW && !s.complete) {
      if (hasMc && s.mcScore != null && s.mcScore !== "") {
        const n = Number(s.mcScore);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    }
    if (hasW) {
      const n = Number(s.total);
      return Number.isFinite(n) ? n : null;
    }
    if (s.mcScore == null || s.mcScore === "") return null;
    const n = Number(s.mcScore);
    return Number.isFinite(n) ? n : null;
  }

  function studentNeedsMark(s, asg) {
    if (!s || s.absent) return false;
    if (asgHasWritten(asg)) return s.wScore == null;
    return s.mcScore == null || s.mcScore === "";
  }

  function studentSortFlag(s, asg, mode) {
    if (mode === "missing") return !!(s && s.absent);
    if (mode === "uncorrected") return !!(s && !s.absent && !studentCorrected(asg, s.stno));
    if (mode === "unscored") return studentNeedsMark(s, asg);
    return false;
  }

  function scoreRowAttrs(s, asg, scoreRank) {
    return ' data-stno="' + escapeHtml(s.stno) + '"' +
      ' data-score="' + (scoreRank == null ? "" : String(scoreRank)) + '"' +
      ' data-absent="' + (s.absent ? "1" : "0") + '"' +
      ' data-uncorrected="' + (!s.absent && !studentCorrected(asg, s.stno) ? "1" : "0") + '"' +
      ' data-unscored="' + (studentNeedsMark(s, asg) ? "1" : "0") + '"';
  }

  function sortScoreRoster(rows, asg, mode) {
    const list = (rows || []).slice();
    const m = String(mode || scoresSortMode || "stno");
    const byStno = (a, b) => String(a.stno || "").localeCompare(String(b.stno || ""));
    if (m === "score-asc" || m === "score-desc") {
      const dir = m === "score-asc" ? 1 : -1;
      return list.sort((a, b) => {
        const av = studentScoreRank(a, asg);
        const bv = studentScoreRank(b, asg);
        const aMiss = av == null;
        const bMiss = bv == null;
        if (aMiss && bMiss) return byStno(a, b);
        if (aMiss) return 1;
        if (bMiss) return -1;
        if (av !== bv) return (av - bv) * dir;
        return byStno(a, b);
      });
    }
    if (m === "missing" || m === "uncorrected" || m === "unscored") {
      return list.sort((a, b) => {
        const af = studentSortFlag(a, asg, m);
        const bf = studentSortFlag(b, asg, m);
        if (af !== bf) return af ? -1 : 1;
        return byStno(a, b);
      });
    }
    return list.sort(byStno);
  }

  function applyScoreTableSort(box) {
    const tbody = box && box.querySelector("table.data tbody");
    if (!tbody) return;
    const rows = [...tbody.querySelectorAll("tr.stu-row")];
    if (rows.length < 2) return;
    const stnoOf = (tr) => String(tr.getAttribute("data-stno") || "");
    const rankOf = (tr) => {
      const raw = tr.getAttribute("data-score");
      if (raw === "" || raw == null) return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };
    const flagAttr = scoresSortMode === "missing" ? "data-absent"
      : scoresSortMode === "uncorrected" ? "data-uncorrected"
      : scoresSortMode === "unscored" ? "data-unscored"
      : "";
    rows.sort((a, b) => {
      if (flagAttr) {
        const af = a.getAttribute(flagAttr) === "1";
        const bf = b.getAttribute(flagAttr) === "1";
        if (af !== bf) return af ? -1 : 1;
        return stnoOf(a).localeCompare(stnoOf(b));
      }
      if (scoresSortMode === "score-asc" || scoresSortMode === "score-desc") {
        const dir = scoresSortMode === "score-asc" ? 1 : -1;
        const av = rankOf(a);
        const bv = rankOf(b);
        const aMiss = av == null;
        const bMiss = bv == null;
        if (aMiss && bMiss) return stnoOf(a).localeCompare(stnoOf(b));
        if (aMiss) return 1;
        if (bMiss) return -1;
        if (av !== bv) return (av - bv) * dir;
        return stnoOf(a).localeCompare(stnoOf(b));
      }
      return stnoOf(a).localeCompare(stnoOf(b));
    });
    rows.forEach((tr) => {
      const stno = tr.getAttribute("data-stno") || "";
      const detail = stno ? tbody.querySelector('tr.stu-detail[data-stno="' + stno + '"]') : null;
      tbody.appendChild(tr);
      if (detail) tbody.appendChild(detail);
    });
  }

  function writtenInputDirty(inp) {
    if (!inp) return false;
    const saved = String(inp.getAttribute("data-saved") || "");
    const cur = String(inp.value || "").trim();
    const dirty = cur !== saved;
    inp.classList.toggle("is-dirty", dirty);
    return dirty;
  }

  function snapshotDirtyWritten(root) {
    if (!root) return [];
    return [...root.querySelectorAll("input.wscore.is-dirty")].map((inp) => ({
      stno: inp.getAttribute("data-stno") || "",
      value: inp.value
    }));
  }

  function restoreDirtyWritten(root, dirty) {
    if (!root || !dirty || !dirty.length) return;
    dirty.forEach((d) => {
      const inp = [...root.querySelectorAll("input.wscore")].find((el) => (el.getAttribute("data-stno") || "") === d.stno);
      if (!inp) return;
      inp.value = d.value;
      writtenInputDirty(inp);
    });
  }

  function applyTypedWrittenFromDom(root, opts) {
    if (!root) return 0;
    const dirtyOnly = !!(opts && opts.dirtyOnly);
    let n = 0;
    root.querySelectorAll("input.wscore").forEach((inp) => {
      if (dirtyOnly && !inp.classList.contains("is-dirty")) return;
      const stno = inp.getAttribute("data-stno");
      const aid = inp.getAttribute("data-asg") || "";
      const asg = (state.assignments || []).find((a) => a && String(a.id) === String(aid));
      if (!asg || !stno) return;
      const raw = String(inp.value || "").trim();
      if (raw === "") return;
      const score = Number(raw);
      if (!Number.isFinite(score)) return;
      const max = writtenMaxOf(asg);
      const next = Math.max(0, Math.min(max, score));
      const prev = latestWritten(asg.id, stno);
      upsertWritten(state, {
        id: (prev && prev.id) || uid(),
        assignmentId: asg.id,
        stno,
        score: next,
        max,
        source: "manual",
        at: new Date().toISOString()
      });
      inp.value = String(next);
      n++;
    });
    if (n) try { saveState(state); } catch {}
    return n;
  }

  async function commitWrittenScores(asg, root, opts) {
    const quiet = !!(opts && opts.quiet);
    if (!asg || getRole() !== "teacher") return false;
    if (rejectForeignAssignment(asg)) return false;
    const box = root || $("t-scorebox");
    if (!box) return false;
    box.querySelectorAll("input.wscore").forEach(writtenInputDirty);
    const n = applyTypedWrittenFromDom(box, { dirtyOnly: true });
    if (!n) {
      if (!quiet) status(t("沒有未儲存的長題分數。", "There are no unsaved written marks."));
      return true;
    }
    const doneMsg = n === 1
      ? t("已儲存 1 個長題分數。", "Saved 1 written mark.")
      : t("已儲存 " + n + " 個長題分數。", "Saved " + n + " written marks.");
    if (isLocalUiPreview()) {
      box.querySelectorAll("input.wscore.is-dirty").forEach((inp) => {
        if (String(inp.value || "").trim() === "") return;
        inp.setAttribute("data-saved", String(inp.value || "").trim());
        writtenInputDirty(inp);
      });
      if (!quiet) {
        status("");
        appPopup(doneMsg);
      }
      return true;
    }
    holdRemotePullUntil = Date.now() + 120000;
    status(t("正在儲存長題分數…", "Saving written marks…"));
    if (!quiet) appBusy(t("正在把長題分數存到雲端，請稍候。", "Saving written marks to the cloud. Please wait."));
    try {
      const remote = await pushRemote("saveWrittenScores", {
        assignmentId: asg.id,
        scores: (state.writtenScores || []).filter((s) => s.assignmentId === asg.id)
      });
      const accepted = !!(remote && remote.ok && remote.error !== "timeout" && remote.error !== "save" && remote.error !== "network" && remote.mode !== "local");
      if (!accepted) {
        holdRemotePullUntil = 0;
        const failMsg = t("長題分數未存到雲端。請再按「確定長題分數」。", "Written marks were not saved to the cloud. Tap Save written marks again.");
        status(failMsg, true);
        if (!quiet) appPopup(failMsg, true);
        return false;
      }
      if (remote && remote.state) state = mergeState(state, remote);
      try { saveState(state); } catch {}
      box.querySelectorAll("input.wscore.is-dirty").forEach((inp) => {
        if (String(inp.value || "").trim() === "") return;
        inp.setAttribute("data-saved", String(inp.value || "").trim());
        writtenInputDirty(inp);
      });
      holdRemotePullUntil = Date.now() + 8000;
      status("");
      if (!quiet) appPopup(doneMsg);
      return true;
    } catch {
      holdRemotePullUntil = 0;
      const failMsg = t("長題分數未存到雲端。請再按「確定長題分數」。", "Written marks were not saved to the cloud. Tap Save written marks again.");
      status(failMsg, true);
      if (!quiet) appPopup(failMsg, true);
      return false;
    }
  }

  function manualMcQuestionCount(asg, answers) {
    const n = Number(asg && asg.n);
    if (n > 0) return Math.max(1, Math.min(60, Math.round(n)));
    const len = Array.isArray(answers) ? answers.length : 0;
    return Math.max(1, Math.min(60, len || 1));
  }

  function manualAnswersText(list) {
    const answers = Array.isArray(list) ? list : [];
    if (answers.length && answers.every(Boolean)) return answers.join("");
    return answers.map((a, i) => (a ? (i + 1) + a : "")).filter(Boolean).join(" ");
  }

  function readManualAnswers(root) {
    const qs = root ? [...root.querySelectorAll(".mc-man-q")] : [];
    return qs.map((q) => {
      const on = q.querySelector(".web-bub.on");
      return on ? (on.getAttribute("data-opt") || "") : "";
    });
  }

  function paintManualMc(root, list) {
    if (!root) return;
    root.querySelectorAll(".mc-man-q").forEach((q, i) => {
      const a = (list && list[i]) || "";
      const k = q.getAttribute("data-key") || "";
      q.classList.toggle("ok", !!(a && k && a === k));
      q.classList.toggle("bad", !!(a && k && a !== k && a !== "*"));
      q.querySelectorAll(".web-bub").forEach((b) => {
        b.classList.toggle("on", (b.getAttribute("data-opt") || "") === a);
      });
    });
  }

  function manualMcEditorHtml(stno, tryId, answers, key, n) {
    const list = normalizeMcAnswers(answers, n);
    const qs = list.map((a, i) => {
      const k = key && key[i] ? key[i] : "";
      const mark = a && k && a === k ? " ok" : a && k && a !== k && a !== "*" ? " bad" : "";
      return '<span class="mc-man-q' + mark + '" data-key="' + escapeHtml(k) + '"><i>' + (i + 1) + "</i>" +
        OPTS.map((opt) =>
          '<button type="button" class="web-bub' + (a === opt ? " on" : "") + '" data-qi="' + i + '" data-opt="' + opt + '">' + opt + "</button>"
        ).join("") +
        "</span>";
    }).join("");
    return '<div class="mc-manual" data-stno="' + escapeHtml(stno) + '" data-try="' + escapeHtml(tryId || "") + '">' +
      '<p class="hint">' + t("掃描認不到時，按 A–D 選答案，或貼上 ABCDA…。儲存後用這次計分，不會叫學生重拍。", "If the scan could not be read, pick A–D or paste ABCDA…. Saving counts this try and does not ask the student to rephotograph.") + "</p>" +
      '<div class="mc-manual-bar">' +
        "<label>" + t("貼上答案", "Paste answers") +
          ' <input class="mc-manual-paste" type="text" value="' + escapeHtml(manualAnswersText(list)) + '" placeholder="ABCD… 或 1A 2C" maxlength="400"></label>' +
        '<button type="button" class="btn primary" data-save-manual="1">' + t("儲存手動答案", "Save entered answers") + "</button>" +
      "</div>" +
      '<div class="mc-manual-qs">' + qs + "</div>" +
    "</div>";
  }

  function studentAnswerGrid(answers, key, showKey) {
    const list = Array.isArray(answers) ? answers : [];
    const g = gradeAnswers(list, key);
    const n = Math.max(list.length, (key && key.length) || 0);
    let html = '<div class="qgrid">';
    for (let i = 0; i < n; i++) {
      const a = list[i] || "";
      const k = key && key[i] ? key[i] : "";
      const mark = g.marks[i];
      const cls = a && mark === true ? " ok" : a && mark === false ? " bad" : "";
      html += '<span class="qchip' + cls + '"><i>' + (i + 1) + "</i>" + escapeHtml(a || "–") +
        (showKey && k ? "<em>" + escapeHtml(k) + "</em>" : "") + "</span>";
    }
    return html + "</div>";
  }

  function studentFacilityOf(assignment) {
    if (assignment && Array.isArray(assignment.facility) && assignment.facility.length) return assignment.facility;
    if (getRole() === "teacher" && assignment) {
      return analysisOf(assignment).stats.map((st) => ({ q: st.q, key: st.key, pct: st.pct, n: st.total }));
    }
    return [];
  }

  function studentMcGrade(assignment, mine) {
    if (!assignment || !asgHasMc(assignment) || !mine || !Array.isArray(mine.answers)) return null;
    return gradeAnswers(mine.answers, assignment.key, mcMarkList(assignment));
  }

  function studentVisibleMcScore(assignment) {
    if (!assignment || !asgHasMc(assignment) || !studentCanSeePublishedResults(assignment)) return null;
    const g = studentMcGrade(assignment, studentLastMcScript(assignment));
    return g && g.score != null ? Number(g.score) : null;
  }

  function studentVisibleWrittenScore(assignment) {
    if (!assignment || !asgHasWritten(assignment) || !accountStno()) return null;
    if (!asgReturnedToStudent(assignment, accountStno())) return null;
    const wr = latestWritten(assignment.id, accountStno());
    if (!wr || wr.score == null || wr.score === "") return null;
    const n = Number(wr.score);
    return Number.isFinite(n) ? n : null;
  }

  function studentScoreSummary(assignment) {
    const max = asgTotalMax(assignment);
    const needMc = asgHasMc(assignment);
    const needWr = asgHasWritten(assignment);
    const mc = needMc ? studentVisibleMcScore(assignment) : 0;
    const wr = needWr ? studentVisibleWrittenScore(assignment) : 0;
    const marked = (!needMc || mc != null) && (!needWr || wr != null);
    return {
      max,
      score: marked ? (Number(mc) || 0) + (Number(wr) || 0) : null,
      marked
    };
  }

  function studentScoreLineText(assignment) {
    if (!assignment) return "";
    if (asgSubmissionOnly(assignment)) {
      const submitted = (asgHasMc(assignment) && studentHasMcSubmit(assignment)) || (asgHasWritten(assignment) && studentHasWrittenSubmit(assignment));
      return submitted ? t("已交，不設分數", "Submitted, no score") : t("未交，不設分數", "Not submitted, no score");
    }
    const s = studentScoreSummary(assignment);
    const returnedOn = asgReturnedToStudent(assignment, accountStno());
    if (!returnedOn && !s.marked) return t("滿分 ", "Full marks ") + fmtMark(s.max);
    return t("總分 ", "Full marks ") + fmtMark(s.max) + " · " +
      (s.marked ? t("得分 ", "Score ") + fmtMark(s.score) : t("尚未評改", "not yet marked"));
  }

  function studentScoreLineHtml(assignment) {
    if (!assignment) return "";
    return '<p class="s-asg-score">' + escapeHtml(studentScoreLineText(assignment)) + "</p>";
  }

  function studentLedgerAssignments() {
    return studentAssignmentList(true).slice().sort((a, b) => {
      const da = asgDeadlineIso(a);
      const db = asgDeadlineIso(b);
      if (da && db) return Date.parse(da) - Date.parse(db);
      if (da) return -1;
      if (db) return 1;
      return String(a.title || "").localeCompare(String(b.title || ""), "zh-HK");
    });
  }

  function studentSubmitWasLate(asg) {
    const mc = studentLastMcScript(asg);
    if (mc && mc.late) return true;
    const wr = latestWritten(asg.id, accountStno());
    return !!(wr && wr.late);
  }

  function ledgerScoreWithPct(score, max) {
    const frac = fmtMark(score) + " / " + fmtMark(max);
    const m = Number(max);
    const s = Number(score);
    if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(s)) return frac;
    return frac + " (" + Math.round((s / m) * 100) + "%)";
  }

  function studentLedgerScoreText(asg) {
    const submitted = (asgHasMc(asg) && studentHasMcSubmit(asg)) || (asgHasWritten(asg) && studentHasWrittenSubmit(asg));
    if (asgSubmissionOnly(asg)) return submitted ? t("已交", "Submitted") : "—";
    if (!submitted) return "—";
    const summary = studentScoreSummary(asg);
    if (summary.marked) return ledgerScoreWithPct(summary.score, summary.max);
    const bits = [];
    if (asgHasMc(asg) && studentHasMcSubmit(asg)) {
      const mc = studentVisibleMcScore(asg);
      bits.push("MC " + (mc == null ? t("未發佈", "not published") : ledgerScoreWithPct(mc, mcMaxOf(asg))));
    }
    if (asgHasWritten(asg) && studentHasWrittenSubmit(asg)) {
      const wr = studentVisibleWrittenScore(asg);
      bits.push(t("長題 ", "Written ") + (wr == null
        ? (asgReturnedToStudent(asg, accountStno()) ? t("未入分", "no mark yet") : t("未發還", "not returned"))
        : ledgerScoreWithPct(wr, writtenMaxOf(asg))));
    }
    return bits.length ? bits.join(" · ") : t("尚未評改", "Not yet marked");
  }

  function studentLedgerStatusText(asg) {
    const bits = [];
    if (asgHasMc(asg)) bits.push(studentHasMcSubmit(asg) ? t("MC 已交", "MC submitted") : t("MC 未交", "MC not submitted"));
    if (asgHasWritten(asg)) bits.push(studentHasWrittenSubmit(asg) ? t("作答紙已交", "Written submitted") : t("作答紙未交", "Written not submitted"));
    if (!bits.length) bits.push(t("沒有要交的部分", "Nothing to submit"));
    if (studentSubmitWasLate(asg)) bits.push(t("遲交", "Late"));
    if (studentCorrectionPending(asg)) bits.push(t("未提交改正", "Corrections not submitted"));
    else if (asgReturnedToStudent(asg, accountStno())) bits.push(t("已發還", "Returned"));
    else if (!studentPendingMiss(asg).length) bits.push(t("等候批改", "Waiting for marks"));
    return bits.join(" · ");
  }

  function studentLedgerCheckText(asg) {
    if (asgSubmissionOnly(asg)) {
      if (studentPendingMiss(asg).length) return t("尚未齊件，請補交。", "Something is still missing. Please submit it.");
      return t("已交，這份不設分數。", "Submitted. This assignment has no score.");
    }
    if (studentCorrectionPending(asg)) {
      return t("老師已發還已批改作業。你還沒提交改正。", "The teacher has returned your marked work. You have not submitted corrections yet.");
    }
    if (studentPendingMiss(asg).length) return t("尚未齊件，請補交。", "Something is still missing. Please submit it.");
    if (studentScoreSummary(asg).marked) return t("分數已出，可核對。", "Score is out. Please check it.");
    return t("已交，分數未出。", "Submitted. Score not out yet.");
  }

  function studentLedgerToolsHtml() {
    return '<div class="s-sec-head"><h2>' + t("成績總匯及核對", "Score summary and check") + "</h2>" +
      '<div class="s-sec-head-tools">' +
        '<button type="button" class="btn" id="s-ledger-report">' + t("生成成績單", "Academic summary") + "</button>" +
        '<button type="button" class="btn" id="s-ledger-pdf">' + t("下載 PDF", "Download PDF") + "</button>" +
        '<button type="button" class="btn" id="s-ledger-print">' + t("列印", "Print") + "</button>" +
      "</div></div>";
  }

  function studentLedgerSummaryText(list) {
    const missing = list.filter((a) => studentPendingMiss(a).length).length;
    const scored = list.filter((a) => studentScoreSummary(a).marked).length;
    const pendingFix = list.filter((a) => studentCorrectionPending(a)).length;
    return t(
      "共 " + list.length + " 份。未齊 " + missing + " 份，已有總分 " + scored + " 份，未提交改正 " + pendingFix + " 份。分數只顯示老師已發佈或已發還的部分。",
      list.length + " assignments. " + missing + " incomplete, " + scored + " with a total, " + pendingFix + " still needing corrections. Scores appear only after the teacher publishes or returns them."
    );
  }

  function studentLedgerIdentity() {
    const me = getSession() || {};
    const stno = String(me.stno || accountStno() || "");
    const listed = (state && Array.isArray(state.classLists) ? state.classLists : [])
      .find((row) => row && String(row.stno) === stno) || null;
    const nick = String(me.name || (listed && listed.name) || "").trim();
    const real = String(me.realName || (listed && listed.realName) || "").trim();
    return {
      school: (state && state.schoolName) || "HTMS",
      stno: stno ? stnoLabel(stno) : "—",
      form: formLabel(formOfStno(stno)),
      nick: nick || "—",
      real: real || "—",
      subjects: subjectsLabel(me.subjects)
    };
  }

  function studentLedgerPrintHtml() {
    const list = studentLedgerAssignments();
    const idn = studentLedgerIdentity();
    const when = formatDeadlineWhen(new Date().toISOString());
    const field = (label, value, wide) => '<div' + (wide ? ' class="span2"' : "") + "><span>" + escapeHtml(label) + "</span><b>" + escapeHtml(value || "—") + "</b></div>";
    const rows = list.map((asg) => {
      const gap = studentPendingMiss(asg).length || studentCorrectionPending(asg);
      const meta = asgShortMeta(asg);
      return '<tr class="' + (gap ? "is-gap" : "") + '">' +
        "<td><b>" + escapeHtml(asg.title || t("未命名", "Untitled")) + "</b>" +
          (meta ? '<span class="muted">' + escapeHtml(meta) + "</span>" : "") + "</td>" +
        "<td>" + escapeHtml(studentLedgerStatusText(asg)) + "</td>" +
        "<td>" + escapeHtml(studentLedgerScoreText(asg)) + "</td>" +
        "<td>" + escapeHtml(studentLedgerCheckText(asg)) + "</td>" +
      "</tr>";
    }).join("");
    return '<div class="ledger-sheet">' +
      '<div class="ledger-kicker">' + escapeHtml(idn.school) + "</div>" +
      "<h2>" + t("成績總匯及核對", "Score summary and check") + "</h2>" +
      '<p class="ledger-when">' + escapeHtml(t("列印時間 ", "Printed ") + when) + "</p>" +
      '<div class="ledger-id">' +
        field(t("學號", "Class no."), idn.stno) +
        field(t("年級", "Form"), idn.form) +
        field(t("暱稱", "Nickname"), idn.nick) +
        field(t("真實姓名", "Real name"), idn.real) +
        field(t("科目", "Subjects"), idn.subjects, true) +
      "</div>" +
      (list.length
        ? '<p class="hint">' + escapeHtml(studentLedgerSummaryText(list)) + "</p>" +
          "<table><thead><tr>" +
            "<th>" + t("作業", "Assignment") + "</th>" +
            "<th>" + t("繳交狀態", "Submission") + "</th>" +
            "<th>" + t("分數", "Score") + "</th>" +
            "<th>" + t("核對", "Check") + "</th>" +
          "</tr></thead><tbody>" + rows + "</tbody></table>"
        : '<p class="hint">' + t("目前沒有你的作業。", "You have no assignments yet.") + "</p>") +
    "</div>";
  }

  function studentReportAssignments() {
    return studentLedgerAssignments().slice().sort(focusAsgOrder);
  }

  function studentReportPct(score, max) {
    const m = Number(max);
    const s = Number(score);
    if (!(m > 0) || !Number.isFinite(s)) return null;
    return Math.round(1000 * s / m) / 10;
  }

  function studentReportRows(assignments) {
    let prev = null;
    const missing = [];
    const items = (assignments || []).map((asg) => {
      const name = combineAsgLabel(asg);
      const hasMc = asgHasMc(asg);
      const hasW = asgHasWritten(asg);
      const mcIn = hasMc && studentHasMcSubmit(asg);
      const wrIn = hasW && studentHasWrittenSubmit(asg);
      const mcScore = studentVisibleMcScore(asg);
      const wrScore = studentVisibleWrittenScore(asg);
      const mcOk = mcScore != null;
      const wrOk = wrScore != null;
      let scoreText = t("未交", "Not submitted");
      let pct = null;
      if (asgSubmissionOnly(asg)) {
        if (!mcIn && !wrIn) missing.push(name);
        else scoreText = t("已交", "Submitted");
        return { asg, name, scoreText, pct: null, delta: null };
      }
      const hiddenMc = t("MC 未發佈", "MC not published");
      const hiddenWr = asgReturnedToStudent(asg, accountStno())
        ? t("長題未有分", "Written not scored")
        : t("長題未發還", "Written not returned");
      if (!mcIn && !wrIn) {
        missing.push(name);
      } else if (hasMc && hasW) {
        const mcBit = mcOk
          ? ("MC " + fmtMark(mcScore) + "/" + fmtMark(mcMaxOf(asg)))
          : (mcIn ? hiddenMc : t("MC 未交", "MC not submitted"));
        const wrBit = wrOk
          ? (t("長題 ", "Written ") + fmtMark(wrScore) + "/" + fmtMark(writtenMaxOf(asg)))
          : (wrIn ? hiddenWr : t("長題未交", "Written not submitted"));
        if (mcOk && wrOk) {
          const score = Number(mcScore) + Number(wrScore);
          const max = mcMaxOf(asg) + writtenMaxOf(asg);
          pct = studentReportPct(score, max);
          scoreText = pct == null ? (mcBit + t("，", ", ") + wrBit) : (fmtMark(score) + " / " + fmtMark(max));
        } else {
          scoreText = mcBit + t("，", ", ") + wrBit;
          if (!mcIn) missing.push(name + t("（MC）", " (MC)"));
          if (!wrIn) missing.push(name + t("（長題）", " (written)"));
        }
      } else if (hasMc) {
        if (mcOk) {
          pct = studentReportPct(mcScore, mcMaxOf(asg));
          scoreText = fmtMark(mcScore) + " / " + fmtMark(mcMaxOf(asg));
        } else scoreText = t("已交，未發佈", "Submitted, not published");
      } else if (wrOk) {
        pct = studentReportPct(wrScore, writtenMaxOf(asg));
        scoreText = fmtMark(wrScore) + " / " + fmtMark(writtenMaxOf(asg));
      } else {
        scoreText = asgReturnedToStudent(asg, accountStno())
          ? t("已交，未有分", "Submitted, no score")
          : t("已交，未發還", "Submitted, not returned");
      }
      const delta = pct != null && prev != null ? Math.round((pct - prev) * 10) / 10 : null;
      if (pct != null) prev = pct;
      return { asg, name, scoreText, pct, delta };
    });
    return {
      items,
      avg: overviewTypeAvgs(items.map((item) => ({ pct: item.pct })), assignments),
      missing,
      note: t(
        "同時有 MC 和長題的作業，要兩邊分數都已向你公開才計百分比。未發佈或未發還的分數不會印出。只交一邊時，分數欄寫出已公開的一邊，缺交列出未交的一邊。平均只計已有百分比的作業，不把原始分數加總。與上次是百分比的相差。",
        "A paper with both MC and written gets a percent only when both scores have been released to you. Unpublished or unreturned marks are left off. If only one part is in, the score shows the released part and Missing names the other. Averages use only assignments that already have a percent, without adding raw marks. Change is the difference in percent."
      )
    };
  }

  function printStudentScoreReport() {
    const assignments = studentReportAssignments();
    if (!assignments.length) {
      status(t("目前沒有你的作業。", "You have no assignments yet."), true);
      return;
    }
    const me = getSession() || {};
    const stno = String(me.stno || accountStno() || "");
    const subjects = [];
    assignments.forEach((asg) => {
      const lab = subjectLabel(asg.subject);
      if (lab && subjects.indexOf(lab) < 0) subjects.push(lab);
    });
    const stu = {
      stno,
      realName: me.realName || "",
      name: me.name || "",
      form: formOfStno(stno),
      subjectText: subjects.join(" · ")
    };
    const root = $("print-root");
    if (!root) return;
    const when = formatAt(new Date().toISOString());
    root.innerHTML = reportCardHtml(stu, assignments, when, studentReportRows(assignments));
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
      root.innerHTML = "";
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function printStudentLedger() {
    const root = $("print-root");
    if (!root) return;
    root.innerHTML = studentLedgerPrintHtml();
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  async function downloadStudentLedgerPdf() {
    if (!window.jspdf || !window.html2canvas) {
      printStudentLedger();
      return;
    }
    status(t("正在準備 PDF…", "Preparing PDF…"));
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:-8000px;top:0;background:#fff;";
    holder.innerHTML = studentLedgerPrintHtml();
    const node = holder.firstElementChild;
    document.body.appendChild(holder);
    try {
      const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff" });
      const JsPDF = window.jspdf.jsPDF;
      const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageW = 210;
      const pageH = 297;
      const imgH = (canvas.height * pageW) / canvas.width;
      const img = canvas.toDataURL("image/jpeg", 0.92);
      let heightLeft = imgH;
      let pos = 0;
      doc.addImage(img, "JPEG", 0, pos, pageW, imgH);
      heightLeft -= pageH;
      while (heightLeft > 1) {
        pos -= pageH;
        doc.addPage();
        doc.addImage(img, "JPEG", 0, pos, pageW, imgH);
        heightLeft -= pageH;
      }
      const me = getSession();
      doc.save("HTMS-score-summary-" + ((me && me.stno) || "student") + ".pdf");
      status(t("已下載成績總匯 PDF。", "Score summary PDF downloaded."));
    } catch {
      status(t("未能產生 PDF，改為開啟列印。", "Could not make the PDF. Opening print instead."), true);
      printStudentLedger();
    } finally {
      if (holder.parentNode) holder.parentNode.removeChild(holder);
    }
  }

  function studentLedgerHtml() {
    const list = studentLedgerAssignments();
    if (!list.length) {
      return studentLedgerToolsHtml() +
        '<p class="hint">' + t("目前沒有你的作業。", "You have no assignments yet.") + "</p>";
    }
    return studentLedgerToolsHtml() +
      '<p class="hint">' + escapeHtml(studentLedgerSummaryText(list)) + "</p>" +
      '<div class="table-wrap"><table class="data ledger"><thead><tr>' +
        "<th>" + t("作業", "Assignment") + "</th>" +
        "<th>" + t("繳交狀態", "Submission") + "</th>" +
        "<th>" + t("分數", "Score") + "</th>" +
        "<th>" + t("核對", "Check") + "</th>" +
        "<th></th>" +
      "</tr></thead><tbody>" +
      list.map((asg) => {
        const gap = studentPendingMiss(asg).length || studentCorrectionPending(asg);
        const meta = asgShortMeta(asg);
        return '<tr class="' + (gap ? "is-gap" : "") + '">' +
          "<td><b>" + escapeHtml(asg.title || t("未命名", "Untitled")) + "</b>" +
            (meta ? '<div class="muted">' + escapeHtml(meta) + "</div>" : "") + "</td>" +
          "<td>" + escapeHtml(studentLedgerStatusText(asg)) + "</td>" +
          "<td>" + escapeHtml(studentLedgerScoreText(asg)) + "</td>" +
          "<td>" + escapeHtml(studentLedgerCheckText(asg)) + "</td>" +
          '<td><button type="button" class="btn" data-ledger-asg="' + escapeHtml(asg.id) + '">' +
            t("開啟核對", "Open to check") + "</button></td>" +
          "</tr>";
      }).join("") +
      "</tbody></table></div>";
  }

  function openStudentAssignment(id) {
    lastAssignmentId = id;
    if ($("s-asg")) $("s-asg").value = id;
    highlightDueItem(id);
    const asg = selectedAssignment("s-asg");
    paintWebForm();
    paintStudentReview(asg);
    paintMcTools(asg);
    paintWrittenTools(asg);
    const review = $("s-review");
    if (review && review.scrollIntoView) review.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function paintStudentLedger() {
    const host = $("s-ledger-box");
    const btn = $("s-ledger");
    if (btn) btn.setAttribute("aria-expanded", studentLedgerOpen ? "true" : "false");
    if (!host) return;
    host.hidden = !studentLedgerOpen;
    if (!studentLedgerOpen) {
      host.innerHTML = "";
      return;
    }
    host.innerHTML = studentLedgerHtml();
    if ($("s-ledger-report")) $("s-ledger-report").onclick = () => printStudentScoreReport();
    if ($("s-ledger-pdf")) $("s-ledger-pdf").onclick = () => downloadStudentLedgerPdf();
    if ($("s-ledger-print")) $("s-ledger-print").onclick = () => printStudentLedger();
    host.querySelectorAll("[data-ledger-asg]").forEach((el) => {
      el.onclick = () => openStudentAssignment(el.getAttribute("data-ledger-asg") || "");
    });
  }

  function studentScoreBadgeHtml(assignment) {
    if (!assignment) return "";
    return '<span class="mc-score-badge">' + escapeHtml(studentScoreLineText(assignment)) + "</span>";
  }

  function studentSecHeadHtml(title, extras) {
    return '<div class="s-sec-head"><h2>' + title + "</h2>" +
      '<div class="s-sec-head-tools">' + (extras || "") + "</div></div>";
  }

  function studentWorkStatusHtml(assignment, extras) {
    if (!assignment) return "";
    const returnedOn = asgReturnedToStudent(assignment, accountStno());
    const miss = studentPendingMiss(assignment);
    const locked = !asgOpen(assignment);
    const paperOnly = asgPaperOnly(assignment);
    let tone = "is-ok";
    let kicker = t("已交卷", "Submitted");
    let body = t("等候老師批改或發還。", "Waiting for marking or return.");
    if (returnedOn && studentCorrectionPending(assignment)) {
      tone = "is-due";
      kicker = t("已發還", "Returned");
      body = t("老師已發還已批改作業。你還沒提交改正。", "The teacher has returned your marked work. You have not submitted corrections yet.");
    } else if (returnedOn) {
      tone = "is-back";
      kicker = t("已發還", "Returned");
      body = t("交卷已關。", "Submitting is closed.");
    } else if (getRole() === "student" && !studentCanAccess(assignment, getSession())) {
      tone = "is-lock";
      kicker = t("不是你的作業", "Not your assignment");
      body = studentBlockReason(assignment);
    } else if (locked) {
      tone = "is-lock";
      kicker = t("已上鎖", "Locked");
      body = t("不能再交。仍可下載空白紙。", "You cannot submit. You may still download a blank sheet.");
    } else if (paperOnly) {
      tone = "is-paper";
      kicker = t("只收紙本", "Paper only");
      body = (miss.length ? pendingMissText(miss) + " · " : "") +
        t("請列印後交回老師。", "Print and hand it in to the teacher.");
    } else if (miss.length) {
      tone = "is-due";
      kicker = t("尚未繳交", "To submit");
      body = pendingMissText(miss);
    }
    return '<div class="s-status ' + tone + '">' +
      '<div class="s-status-main"><b>' + kicker + "</b><span>" + body + "</span></div>" +
      '<div class="s-status-tools">' + (extras || "") + studentScoreBadgeHtml(assignment) + "</div>" +
    "</div>";
  }

  function studentReviewRows(assignment, mine) {
    const n = (assignment && assignment.n) || 0;
    const canSee = !!(mine && Array.isArray(mine.answers));
    const key = canSee ? ((assignment && assignment.key) || []) : [];
    const answers = canSee ? mine.answers : [];
    const fac = canSee ? studentFacilityOf(assignment) : [];
    const g = studentMcGrade(assignment, mine) || { marks: [] };
    const rows = [];
    for (let i = 0; i < n; i++) {
      const a = answers[i] || "";
      const k = key[i] || "";
      const mark = mine ? g.marks[i] : null;
      const st = fac.find((f) => f && f.q === i + 1) || fac[i] || null;
      rows.push({
        q: i + 1,
        you: a,
        key: k,
        mark,
        pct: st && st.pct != null ? st.pct : null
      });
    }
    return rows;
  }

  function studentReviewTableHeadHtml() {
    return "<thead><tr>" +
      "<th>" + t("題", "Q") + "</th>" +
      "<th>" + t("你的答案", "Your answer") + "</th>" +
      "<th>" + t("正確答案", "Correct") + "</th>" +
      "<th>" + t("對錯", "Right / wrong") + "</th>" +
      "<th>" + t("全班答對率", "Class correct") + "</th>" +
      "</tr></thead>";
  }

  function studentReviewTableBodyHtml(rows) {
    let html = "<tbody>";
    rows.forEach((r) => {
      const rowCls = r.mark === true ? "ok" : r.mark === false ? "bad" : "";
      const verdict = r.mark === true ? t("對", "Right") : r.mark === false ? t("錯", "Wrong") : "—";
      const pct = r.pct == null ? "—" : (String(r.pct).indexOf(".") >= 0 ? r.pct : r.pct) + "%";
      html += '<tr class="' + rowCls + '"><td>' + r.q + "</td>" +
        '<td class="you">' + escapeHtml(r.you || "—") + "</td>" +
        "<td>" + escapeHtml(r.key || "—") + "</td>" +
        "<td>" + verdict + "</td>" +
        "<td>" + escapeHtml(String(pct)) + "</td></tr>";
    });
    return html + "</tbody>";
  }

  function studentReviewMiniTableHtml(rows) {
    return "<table>" + studentReviewTableHeadHtml() + studentReviewTableBodyHtml(rows) + "</table>";
  }

  function studentReviewTableHtml(assignment, mine, opts) {
    if (!mine || !Array.isArray(mine.answers)) return "";
    const print = !!(opts && opts.print);
    const rows = studentReviewRows(assignment, mine);
    if (!print) {
      return '<table class="rev-table">' + studentReviewTableHeadHtml() + studentReviewTableBodyHtml(rows) + "</table>";
    }
    const band = 5;
    if (rows.length < 6) return studentReviewMiniTableHtml(rows);
    let html = '<div class="rev-mc-grid">';
    for (let i = 0; i < rows.length; i += band * 2) {
      const left = rows.slice(i, i + band);
      const right = rows.slice(i + band, i + band * 2);
      html += '<div class="rev-mc-band' + (right.length ? "" : " one") + '">';
      html += studentReviewMiniTableHtml(left);
      if (right.length) html += studentReviewMiniTableHtml(right);
      html += "</div>";
    }
    return html + "</div>";
  }

  function scoreFrac(score, max) {
    if (max == null || max === "") return "—";
    if (score == null || score === "") return "—/" + fmtMark(max);
    return fmtMark(score) + "/" + fmtMark(max);
  }

  function scoreFracPct(score, max) {
    const frac = scoreFrac(score, max);
    if (score == null || score === "" || max == null || max === "" || !Number(max)) return frac;
    const pct = Math.round((Number(score) / Number(max)) * 100);
    return frac + " (" + pct + "%)";
  }

  function studentPrintScoreBox(assignment) {
    if (asgSubmissionOnly(assignment)) {
      const submitted = (asgHasMc(assignment) && studentHasMcSubmit(assignment)) || (asgHasWritten(assignment) && studentHasWrittenSubmit(assignment));
      return '<div class="rev-sheet-score"><div class="rev-score-row total"><span>' + t("分數", "Score") + "</span><b>" +
        escapeHtml(submitted ? t("已交，不設分數", "Submitted, no score") : t("未交，不設分數", "Not submitted, no score")) +
        "</b></div></div>";
    }
    const hasMc = asgHasMc(assignment);
    const hasWr = asgHasWritten(assignment);
    const mcScore = hasMc ? studentVisibleMcScore(assignment) : null;
    const wrScore = hasWr ? studentVisibleWrittenScore(assignment) : null;
    const tot = studentScoreSummary(assignment);
    const row = (label, val, extra) =>
      '<div class="rev-score-row' + (extra ? " " + extra : "") + '"><span>' + label + "</span><b>" + escapeHtml(val) + "</b></div>";
    return '<div class="rev-sheet-score">' +
      row(t("整體總分", "Overall"), tot.marked ? scoreFracPct(tot.score, tot.max) : scoreFrac(null, tot.max), "total") +
      row(t("MC 總分", "MC total"), hasMc ? scoreFrac(mcScore, mcMaxOf(assignment)) : t("沒有", "None")) +
      row(t("長題總分", "Written total"), hasWr ? scoreFrac(wrScore, writtenMaxOf(assignment)) : t("沒有", "None")) +
      "</div>";
  }

  function studentCanPrintResults(assignment) {
    if (!assignment || getRole() !== "student") return false;
    if (asgHasMc(assignment) && studentCanSeePublishedResults(assignment)) return true;
    return !!(asgReturnedToStudent(assignment, accountStno()) && latestTeacherReturnRecs(assignment.id, accountStno()).length);
  }

  function studentReviewPrintHtml(assignment, mine) {
    const me = getSession();
    const who = (me ? stnoLabel(me.stno) : "") + (me && me.name ? " · " + me.name : (mine && mine.name ? " · " + mine.name : ""));
    const showMc = !!(asgHasMc(assignment) && mine && Array.isArray(mine.answers));
    let body = "";
    if (showMc) {
      body += "<h3>" + t("選擇題", "Multiple choice") + "</h3>";
      body += "<p>" + t("綠＝你選對，紅＝你選錯。答對率是全班計分的那一次。", "Green = your choice is right, red = wrong. Class % uses each student’s counted script.") + "</p>";
      body += studentReviewTableHtml(assignment, mine, { print: true });
    } else if (asgHasMc(assignment)) {
      body += "<p>" + t("尚未可列印選擇題結果（須已發佈答案並已交卷）。", "MC results are not ready to print (answers must be published and you must have submitted).") + "</p>";
    }
    if (asgHasWritten(assignment)) {
      body += "<h3>" + t("長題（老師批改）", "Written (teacher marked)") + "</h3>";
      body += "<p>" + t("下一頁起為老師批改頁（如已發還）。", "Teacher-marked pages follow, if the script has been returned.") + "</p>";
    }
    return '<div class="rev-sheet">' +
      '<div class="rev-sheet-top">' +
        '<div class="rev-sheet-meta">' +
          '<div class="rev-sheet-school">' + escapeHtml(state.schoolName || "HTMS") + "</div>" +
          '<div class="rev-sheet-asg">' + escapeHtml(assignment.title || "") +
            (asgShortMeta(assignment) ? " · " + escapeHtml(asgShortMeta(assignment)) : "") + "</div>" +
          '<div class="rev-sheet-who">' + escapeHtml(who) + "</div>" +
        "</div>" +
        studentPrintScoreBox(assignment) +
      "</div>" +
      body +
    "</div>";
  }

  async function markRecToPageHtml(rec, opts) {
    const print = !!(opts && opts.print);
    let blob = null;
    try { blob = await storedFileBlob(rec, opts && opts.skipPull ? { skipPull: true } : undefined); } catch {}
    if (!blob) return { html: "", pageCount: 0 };
    const mime = blob.type || rec.mime || "";
    const name = rec.fileName || (/pdf/i.test(mime) ? "mark.pdf" : "mark.jpg");
    try {
      const file = new File([blob], name, { type: mime || (/pdf/i.test(name) ? "application/pdf" : "image/jpeg") });
      const pages = await fileToCanvases(file);
      if (!pages.length) return { html: "", pageCount: 0 };
      const html = pages.map((c, i) => {
        const n = (opts && opts.pageOffset || 0) + i + 1;
        const alt = t("批改頁 ", "Marked page ") + n;
        const src = c.toDataURL("image/jpeg", print ? 0.82 : 0.78);
        if (print) {
          return '<div class="rev-mark-page"><img src="' + src + '" alt="' + escapeHtml(alt) + '"></div>';
        }
        const cap = t("第 ", "Page ") + n + t(" 頁", "");
        return '<figure class="s-mark-page"><img class="s-mark-img" src="' + src + '" alt="' + escapeHtml(alt) + '">' +
          '<figcaption class="hint">' + escapeHtml(cap) + "</figcaption></figure>";
      }).join("");
      return { html, pageCount: pages.length };
    } catch {
      if (print) return { html: "", pageCount: 0 };
      const url = URL.createObjectURL(blob);
      const pdf = /pdf/i.test(mime || name);
      const html = pdf
        ? '<iframe class="s-mark-frame" src="' + url + '#toolbar=1" title="' + escapeHtml(name) + '"></iframe>'
        : '<img class="s-mark-img" src="' + url + '" alt="' + escapeHtml(name) + '">';
      return { html, pageCount: 1 };
    }
  }

  async function studentWrittenMarkPrintHtml(assignment) {
    if (!assignment || !asgReturnedToStudent(assignment, accountStno())) return "";
    const recs = latestTeacherReturnRecs(assignment.id, accountStno());
    if (!recs.length) return "";
    const bits = [];
    let pageOffset = 0;
    for (let i = 0; i < recs.length; i++) {
      const pack = await markRecToPageHtml(recs[i], { print: true, pageOffset });
      if (pack && pack.html) {
        bits.push(pack.html);
        pageOffset += pack.pageCount || 1;
      }
    }
    if (!bits.length) {
      return '<div class="rev-sheet"><p>' + t("未能載入老師批改頁。", "Could not load the marked script.") + "</p></div>";
    }
    return bits.join("");
  }

  async function printStudentReview() {
    const assignment = selectedAssignment("s-asg");
    if (!assignment || !studentCanPrintResults(assignment)) return;
    const mine = studentCanSeePublishedResults(assignment) ? studentLastMcScript(assignment) : null;
    status(t("正在準備列印…", "Preparing print…"));
    let marksHtml = "";
    try {
      marksHtml = await studentWrittenMarkPrintHtml(assignment);
    } catch {}
    const root = $("print-root");
    root.innerHTML = studentReviewPrintHtml(assignment, mine) + marksHtml;
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function exportCsv(assignment) {
    const pack = sortScoreRoster(scoreRoster(assignment), assignment, scoresSortMode);
    const n = assignment.n;
    const head = ["stno", "class", "hwCode", "name", "mc", "mcMax", "written", "writtenMax", "total", "totalMax", "corrected", "attempts", "late"].concat(Array.from({ length: n }, (_, i) => "Q" + (i + 1)));
    const lines = [head.join(",")];
    pack.forEach((s) => {
      const p = parseStno(s.stno);
      const cells = [
        s.stno,
        (p && p.label) || "",
        s.absent ? "" : (s.hwCode || ""),
        csvCell(s.name),
        s.absent || asgSubmissionOnly(assignment) ? "" : s.mcScore,
        s.absent || asgSubmissionOnly(assignment) ? "" : s.mcMax,
        s.absent || asgSubmissionOnly(assignment) ? "" : s.wScore,
        s.absent || asgSubmissionOnly(assignment) ? "" : s.wMax,
        s.absent || asgSubmissionOnly(assignment) ? "" : s.total,
        s.absent || asgSubmissionOnly(assignment) ? "" : s.totalMax,
        studentCorrected(assignment, s.stno) ? "yes" : "",
        s.absent ? 0 : s.tries.length,
        s.absent ? "" : (s.late ? "late" : "")
      ];
      for (let i = 0; i < n; i++) cells.push((s.answers && s.answers[i]) || "");
      lines.push(cells.join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (assignment.title || "mc") + "-scores.csv";
    a.click();
  }

  function csvCell(s) {
    const v = String(s || "");
    if (/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function loadSheetJs() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      s.onload = () => resolve(window.XLSX || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  function loadFflate() {
    if (window.fflate && window.fflate.zipSync) return Promise.resolve(window.fflate);
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/fflate@0.8.2/umd/index.js";
      s.onload = () => resolve(window.fflate && window.fflate.zipSync ? window.fflate : null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  function decodeRosterText(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
      try { return new TextDecoder("utf-16le").decode(bytes); } catch {}
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      try { return new TextDecoder("utf-16be").decode(bytes); } catch {}
    }
    try { return new TextDecoder("utf-8").decode(bytes); } catch {}
    return String.fromCharCode.apply(null, bytes);
  }

  function detectDelim(line) {
    const counts = [
      ["\t", (String(line || "").match(/\t/g) || []).length],
      [",", (String(line || "").match(/,/g) || []).length],
      [";", (String(line || "").match(/;/g) || []).length]
    ];
    counts.sort((a, b) => b[1] - a[1]);
    return counts[0][1] ? counts[0][0] : ",";
  }

  function parseDelimited(text) {
    const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const first = src.split("\n").find((line) => String(line || "").trim()) || "";
    const delim = detectDelim(first);
    const rows = [];
    let row = [];
    let cell = "";
    let q = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (q) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            cell += '"';
            i++;
          } else q = false;
        } else cell += ch;
        continue;
      }
      if (ch === '"') {
        q = true;
        continue;
      }
      if (ch === delim) {
        row.push(cell);
        cell = "";
        continue;
      }
      if (ch === "\n") {
        row.push(cell);
        cell = "";
        if (row.some((c) => String(c).trim())) rows.push(row);
        row = [];
        continue;
      }
      cell += ch;
    }
    row.push(cell);
    if (row.some((c) => String(c).trim())) rows.push(row);
    return rows;
  }

  function rosterColKey(h) {
    const s = String(h || "").trim().toLowerCase()
      .replace(/[()（）]/g, "")
      .replace(/[_\s./]+/g, "");
    if (!s) return "";
    if (s.indexOf("realname") >= 0 || s.indexOf("真實姓名") >= 0 || s === "真名" || s === "中文姓名") return "realName";
    if (s.indexOf("nickname") >= 0 || s.indexOf("暱稱") >= 0) return "name";
    if (s === "stno" || s === "classno" || s === "classnumber" || s === "classno." || s.indexOf("學號") >= 0 || s === "帳戶" || s === "account") return "stno";
    if (s === "class" || s === "classlabel" || s === "班號" || s === "班別") return "label";
    if (s === "name" || s === "姓名" || s === "學生姓名") return "nameOrReal";
    return "";
  }

  function mapRosterHeader(cells) {
    const keys = (cells || []).map(rosterColKey);
    const hasReal = keys.indexOf("realName") >= 0;
    const hasNick = keys.indexOf("name") >= 0;
    return keys.map((k) => {
      if (k === "nameOrReal") return hasReal || hasNick ? "name" : "realName";
      return k;
    });
  }

  function rowsFromRosterTable(table) {
    const lines = (table || []).filter((row) => Array.isArray(row) && row.some((c) => String(c == null ? "" : c).trim()));
    if (!lines.length) return [];
    let headerAt = 0;
    let keys = mapRosterHeader(lines[0]);
    if (keys.indexOf("stno") < 0 && keys.indexOf("label") < 0) {
      const second = lines[1] ? mapRosterHeader(lines[1]) : [];
      if (second.indexOf("stno") >= 0 || second.indexOf("label") >= 0) {
        headerAt = 1;
        keys = second;
      } else {
        keys = ["stno", "realName"];
        headerAt = -1;
      }
    }
    const start = headerAt < 0 ? 0 : headerAt + 1;
    const out = [];
    for (let i = start; i < lines.length; i++) {
      const row = lines[i] || [];
      const rec = {};
      if (headerAt < 0) {
        rec.stno = String(row[0] == null ? "" : row[0]).trim();
        rec.realName = String(row[1] == null ? "" : row[1]).trim();
      } else {
        keys.forEach((k, idx) => {
          if (!k) return;
          rec[k] = String(row[idx] == null ? "" : row[idx]).trim();
        });
      }
      out.push(rec);
    }
    return out;
  }

  function studentRosterAoA() {
    const list = filteredRoster();
    const header = ["學號", "班號", "暱稱", "真實姓名", "年級", "科目"];
    const rows = list.map((a) => {
      const p = parseStno(a.stno);
      return [
        a.stno,
        p ? p.label : "",
        a.name || "",
        a.realName || "",
        formLabel(formOfStno(a.stno)),
        subjectsLabel(a.subjects)
      ];
    });
    return { header, rows, list };
  }

  async function exportStudentRoster() {
    const pack = studentRosterAoA();
    const aoa = [pack.header].concat(pack.rows);
    const xlsx = await loadSheetJs();
    const stamp = studentRosterForm ? ("-f" + studentRosterForm) : "";
    if (xlsx) {
      const ws = xlsx.utils.aoa_to_sheet(aoa);
      pack.list.forEach((a, i) => {
        const addr = xlsx.utils.encode_cell({ r: i + 1, c: 0 });
        ws[addr] = { t: "s", v: String(a.stno) };
      });
      const wb = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(wb, ws, "Students");
      xlsx.writeFile(wb, "students-roster" + stamp + ".xlsx");
      return;
    }
    const lines = aoa.map((row) => row.map(csvCell).join(","));
    downloadBlob(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }), "students-roster" + stamp + ".csv");
  }

  async function parseStudentRosterFile(file) {
    const name = String((file && file.name) || "").toLowerCase();
    if (/\.xlsx?$/.test(name)) {
      const xlsx = await loadSheetJs();
      if (!xlsx) throw new Error("xlsx");
      const buf = await file.arrayBuffer();
      const wb = xlsx.read(new Uint8Array(buf), { type: "array", cellDates: false, raw: false });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const table = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
      return rowsFromRosterTable(table);
    }
    const buf = await file.arrayBuffer();
    return rowsFromRosterTable(parseDelimited(decodeRosterText(buf)));
  }

  function studentRosterPatches(rows) {
    const byStno = new Map(currentRoster().map((a) => [a.stno, a]));
    const patches = [];
    const missing = [];
    const seen = new Set();
    (rows || []).forEach((row) => {
      const stno = normalizeStno(row && row.stno) || normalizeStno(row && row.label);
      if (!stno || seen.has(stno)) return;
      seen.add(stno);
      const acc = byStno.get(stno);
      if (!acc) {
        missing.push(stno);
        return;
      }
      const patch = { stno };
      const real = String((row && row.realName) || "").trim();
      const nick = String((row && row.name) || "").trim();
      if (real && real !== String(acc.realName || "")) patch.realName = real;
      if (nick && nick !== String(acc.name || "")) patch.name = nick;
      if (patch.realName != null || patch.name != null) patches.push(patch);
    });
    return { patches, missing };
  }

  async function teacherBulkUpdateStudents(patches) {
    if (!canEditStudentNames()) return { ok: false, error: "forbidden" };
    if (!patches.length) return { ok: true, updated: 0, skipped: 0, missing: [] };
    try {
      const remote = await api({ op: "bulkUpdateStudents", rows: patches });
      if (remote && remote.ok) {
        if (remote.state) {
          state = isolateTeacherState(mergeState(state, remote));
          saveState(state);
          if (Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
        } else {
          patches.forEach((p) => {
            const i = roster.findIndex((a) => a.stno === p.stno);
            if (i < 0) return;
            if (p.realName != null) roster[i].realName = p.realName;
            if (p.name != null) roster[i].name = p.name;
          });
        }
        applySyncResult(remote);
        return {
          ok: true,
          updated: Number(remote.updated) || patches.length,
          skipped: Number(remote.skipped) || 0,
          missing: Array.isArray(remote.missing) ? remote.missing : []
        };
      }
      if (remote && remote.mode === "local") return localBulkUpdateStudents(patches);
      if (remote && remote.error) return { ok: false, error: remote.error };
    } catch {}
    return localBulkUpdateStudents(patches);
  }

  function localBulkUpdateStudents(patches) {
    if (!canEditStudentNames()) return { ok: false, error: "forbidden" };
    const list = loadLocalAccounts();
    let updated = 0;
    const missing = [];
    patches.forEach((p) => {
      const acc = list.find((a) => a.stno === p.stno);
      if (!acc) {
        missing.push(p.stno);
        return;
      }
      let changed = false;
      if (p.realName && p.realName !== String(acc.realName || "")) {
        acc.realName = p.realName;
        changed = true;
      }
      if (p.name && p.name !== String(acc.name || "")) {
        acc.name = p.name;
        changed = true;
      }
      if (changed) {
        updated++;
        const i = roster.findIndex((a) => a.stno === p.stno);
        const row = { stno: acc.stno, name: acc.name || "", realName: acc.realName || "", subjects: acc.subjects, createdAt: acc.createdAt || "" };
        if (i >= 0) roster[i] = row;
      }
    });
    if (updated) saveLocalAccounts(list);
    return { ok: true, local: true, updated, skipped: patches.length - updated - missing.length, missing };
  }

  let studentView = "home";
  let studentLedgerOpen = false;

  function stopDueTicker() {
    if (dueTimer) {
      clearInterval(dueTimer);
      dueTimer = null;
    }
  }

  function highlightDueItem(id) {
    document.querySelectorAll("#s-due .due-row").forEach((el) => {
      el.classList.toggle("on", el.getAttribute("data-id") === String(id || ""));
    });
  }

  function selectStudentAssignment(id) {
    if (!id) return;
    lastAssignmentId = id;
    const sel = $("s-asg");
    if (sel) {
      const ok = [...sel.options].some((o) => o.value === id);
      if (ok) sel.value = id;
    }
    highlightDueItem(id);
    paintWebForm();
    paintStudentReview(selectedAssignment("s-asg"));
    paintMcTools(selectedAssignment("s-asg"));
    paintWrittenTools(selectedAssignment("s-asg"));
  }

  function paintStudentDue() {
    const host = $("s-due");
    if (!host) {
      stopDueTicker();
      return;
    }
    const list = studentPendingAssignments();
    if (!list.length) {
      host.hidden = true;
      host.className = "web-card due-list";
      host.innerHTML = "";
      stopDueTicker();
      return;
    }
    const selected = ($("s-asg") && $("s-asg").value) || lastAssignmentId || "";
    host.hidden = false;
    host.className = "web-card due-list";
    let markedHot = false;
    host.innerHTML =
      "<h2>" + t("尚未繳交", "Still to submit") + "</h2>" +
      '<div class="due-list-items">' +
      list.map((a) => {
        const iso = asgDeadlineIso(a);
        const overdue = !!(iso && Date.now() >= Date.parse(iso));
        const typeLab = asgTypeLabel(a);
        const miss = studentPendingMiss(a);
        const hot = !overdue && !markedHot;
        if (hot) markedHot = true;
        const src = asgSourceBits(a).join(" · ");
        const meta = [typeLab, subjectLabel(a.subject), pendingMissText(miss)].filter(Boolean).join(" · ");
        return '<button type="button" class="due-row' +
          (overdue ? " overdue" : hot ? " hot" : "") +
          (String(a.id) === String(selected) ? " on" : "") +
          '" data-id="' + escapeHtml(String(a.id)) + '"' +
          (iso ? ' data-due="' + escapeHtml(iso) + '"' : "") + ">" +
          '<span class="ttl">' +
            (meta ? '<span class="asg-meta">' + escapeHtml(meta) + "</span>" : "") +
            "<strong>" + escapeHtml(a.title || t("未命名", "Untitled")) + "</strong>" +
            (src ? '<span class="asg-source-inline">' + escapeHtml(src) + "</span>" : "") +
            '<span class="due-when">' + (iso
              ? escapeHtml(formatDeadlineWhen(iso))
              : t("未設定截止日期", "No deadline set")) + "</span>" +
          "</span>" +
          (iso ? '<span class="due-clock" aria-hidden="true"></span>' : "") +
        "</button>";
      }).join("") +
      "</div>";
    host.querySelectorAll(".due-row").forEach((btn) => {
      btn.onclick = () => selectStudentAssignment(btn.getAttribute("data-id"));
    });
    const tick = () => {
      const box = $("s-due");
      if (!box) {
        stopDueTicker();
        return;
      }
      box.querySelectorAll(".due-row[data-due]").forEach((item) => {
        const iso = item.getAttribute("data-due");
        const left = Date.parse(iso) - Date.now();
        const overdue = left < 0;
        item.classList.toggle("overdue", overdue);
        if (overdue) item.classList.remove("hot");
        const clock = item.querySelector(".due-clock");
        if (clock) clock.textContent = formatDueClock(left);
      });
    };
    tick();
    stopDueTicker();
    dueTimer = setInterval(tick, 1000);
  }

  function renderGate() {
    stopDueTicker();
    const already = $("gate") && !$("gate").hidden;
    $("app-student").hidden = true;
    $("app-teacher").hidden = true;
    $("gate").hidden = false;
    $("who").textContent = "";
    if ($("btn-logout")) $("btn-logout").hidden = true;
    if ($("btn-profile")) $("btn-profile").hidden = true;
    if (!already) {
      showGatePane("student");
      showStuForm("login");
    }
  }

  function showGatePane(which) {
    if ($("gate-stu")) $("gate-stu").hidden = which !== "student";
    if ($("gate-tch")) $("gate-tch").hidden = which !== "teacher";
    if ($("gate-tab-stu")) $("gate-tab-stu").classList.toggle("active", which === "student");
    if ($("gate-tab-tch")) $("gate-tab-tch").classList.toggle("active", which === "teacher");
  }

  function showStuForm(which) {
    if ($("stu-login")) $("stu-login").hidden = which !== "login";
    if ($("stu-register")) $("stu-register").hidden = which !== "register";
    gateError("");
    if (which === "register") syncRegSubjectPicks();
  }

  function syncRegSubjectPicks() {
    const raw = $("reg-stno") ? $("reg-stno").value : "";
    const stno = normalizeStno(raw) || String(raw || "").trim();
    const form = formOfStno(stno);
    SUBJECTS.forEach((s) => {
      const el = $("reg-" + s.id.toLowerCase());
      if (!el) return;
      const lab = el.closest("label") || el.parentElement;
      const ok = !form || subjectAllowedForForm(s.id, form);
      if (lab) lab.hidden = !ok;
      if (!ok) el.checked = false;
      if (form === "3" && s.id === "BF") el.checked = true;
    });
  }

  function gateError(msg) {
    const box = $("gate-err");
    if (!box) return;
    box.hidden = !msg;
    box.textContent = msg || "";
  }

  function renderApp() {
    const role = getRole();
    if (!role) {
      renderGate();
      return;
    }
    $("gate").hidden = true;
    $("app-student").hidden = role !== "student";
    $("app-teacher").hidden = role !== "teacher";
    if ($("btn-logout")) $("btn-logout").hidden = false;
    const me = getSession();
    if ($("btn-profile")) {
      $("btn-profile").hidden = false;
      $("btn-profile").classList.toggle("on", role === "student" ? studentView === "profile" : teacherTab === "profile");
    }
    $("who").textContent = role === "teacher"
      ? t("老師 · ", "Teacher · ") + ((me && (me.name || me.account)) ? (me.name || me.account) : TEACHER_USER)
      : (me ? t("學號 ", "No. ") + stnoLabel(me.stno) : t("交功課", "Submit homework"));
    if (role === "student") {
      if (studentView === "profile") {
        stopDueTicker();
        renderProfile();
      } else renderStudent();
    } else {
      stopDueTicker();
      renderTeacher();
    }
  }

  function renderStudent() {
    const box = $("app-student");
    box.innerHTML =
      '<div id="s-due" class="web-card due-list" hidden role="status"></div>' +
      '<div class="web-card s-pick">' +
        "<h2>" + t("作業", "Assignment") + "</h2>" +
        '<div class="row-split">' +
          '<select id="s-asg" aria-label="' + escapeHtml(t("作業", "Assignment")) + '">' + assignmentSelectHtml("s-asg", true) + "</select>" +
          '<button type="button" class="btn" id="s-refresh">' + t("重新整理作業", "Refresh assignments") + "</button>" +
        "</div>" +
        '<div class="actions"><button type="button" class="btn primary" id="s-ledger" aria-expanded="false">' +
          t("成績總匯及核對", "Score summary and check") + "</button>" +
          '<button type="button" class="btn" id="s-report">' + t("生成成績單", "Academic summary") + "</button></div>" +
      "</div>" +
      '<div id="s-ledger-box" class="web-card" hidden></div>' +
      '<div id="s-review"></div>' +
      (studentAssignmentList(true).length ? "" : '<p class="warn">' + (
        (state.assignments || []).length
          ? t("目前沒有你年級或科目的作業。", "There is no assignment for your form or subject yet.")
          : (cloudOk
            ? t("老師尚未開放作業。你仍可下載空白紙；網頁交卷須等老師開放。", "No assignment is open yet. You can still download a blank sheet. Web submit waits until one is open.")
            : t("未能讀到雲端作業。請按「重新整理作業」。若仍沒有，即老師那份只存在他的電腦。", "Could not load cloud assignments. Tap Refresh assignments. If it is still empty, the teacher’s copy is only on their device."))
      ) + "</p>") +
      '<div class="web-card" id="s-web"></div>' +
      '<details class="card fold-card paper-sec" id="s-paper">' +
        "<summary><span>" + t("紙本交卷", "Paper submission") + '</span><span class="fold-hint">' +
          t("列印或上載已填的紙", "Print or upload a filled sheet") + "</span></summary>" +
        '<div class="fold-body">' +
          '<p class="hint">' + t("下載後請用 A4、實際大小列印。紙上已預填你的學號圓圈，請勿改塗其他學號。紙本功課／UT 圓圈：H03、U12。作答紙範本最多 6 頁。", "Download the PDF, then print A4 at actual size. Your class-no. bubbles are pre-filled; do not mark a different number. Paper HW/UT bubbles: H03, U12. Written template up to 6 pages.") + "</p>" +
          '<div class="actions">' +
            '<button type="button" class="btn" id="s-dl-mc">' + t("下載 MC PDF", "Download MC PDF") + "</button>" +
            '<button type="button" class="btn" id="s-dl-wr">' + t("下載作答紙 PDF", "Download written PDF") + "</button>" +
            '<span id="s-wr-pages-wrap">' + writtenPagesSelectHtml("s-wr-pages") + "</span>" +
          "</div>" +
          '<div class="drop" id="s-drop-mc"><strong>' + t("上載已填的 MC 紙", "Upload a filled MC sheet") + "</strong><p>" + t("可上載 PNG、JPG、相片或 PDF（一次最多 6 個檔，每檔最多 100MB）。系統會掃描入分，原件交給老師。", "Upload PNG, JPG, a photo, or PDF (at most 6 files at a time, 100MB each). The system scans and scores it; the original goes to the teacher.") + '</p><input id="s-file-mc" type="file" accept="' + SHEET_ACCEPT + '" multiple><p class="pending-files" id="s-mc-pending" hidden></p><button type="button" class="btn primary" id="s-upload-mc" disabled>' + t("上傳", "Upload") + "</button></div>" +
          '<div class="drop" id="s-drop-pdf"><strong>' + t("上載已填的作答紙", "Upload a filled written sheet") + "</strong><p>" + t("可上載 PNG、JPG、相片或 PDF（一次最多 6 個檔／頁，每檔最多 100MB）。系統會掃描並交給老師；長題分由老師批改後入分。分數圓圈留給老師。", "Upload PNG, JPG, a photo, or PDF (at most 6 files or pages at a time, 100MB each). The system scans it for the teacher; written marks are entered after the teacher grades. Leave the score bubbles for the teacher.") + '</p><input id="s-file-pdf" type="file" accept="' + SHEET_ACCEPT + '" multiple><p class="pending-files" id="s-pdf-pending" hidden></p><button type="button" class="btn primary" id="s-upload-pdf" disabled>' + t("上傳", "Upload") + "</button></div>" +
        "</div>" +
      "</details>";
    bindStudent();
    paintStudentPending("mc");
    paintStudentPending("written");
    paintStudentDue();
    paintWebForm();
    paintStudentReview(selectedAssignment("s-asg"));
    paintMcTools(selectedAssignment("s-asg"));
    paintWrittenTools(selectedAssignment("s-asg"));
    paintStudentLedger();
  }

  function paintStudentReview(assignment) {
    const host = $("s-review");
    if (!host) return;
    if (!assignment) {
      host.innerHTML = "";
      return;
    }
    const bits = [];
    const photoNote = photoReselectOf(assignment);
    if (photoNote && !photoNote.seen) {
      bits.push(
        '<div class="photo-alert" id="s-photo-alert">' +
          "<p>" + escapeHtml(photoReselectMessage(assignment)) + "</p>" +
          '<div class="actions"><button type="button" class="btn" id="s-photo-ack">' + t("知道了", "OK") + "</button></div>" +
        "</div>"
      );
    }
    const sourceBits = [];
    if (asgHasWritten(assignment) && assignment.writtenSource) {
      const schemeText = writtenSchemeLegendText(assignment);
      sourceBits.push('<p class="asg-source asg-source-wr"><span class="asg-source-k">' + t("長題", "Written") + "</span><strong>" + escapeHtml(assignment.writtenSource) + "</strong>" +
        (schemeText
          ? " · " + escapeHtml(schemeText)
          : (assignment.writtenN ? " · " + assignment.writtenN + t("題", "Q") : "")) +
        "</p>");
    }
    if (asgHasMc(assignment) && assignment.mcSource) {
      sourceBits.push('<p class="asg-source asg-source-mc"><span class="asg-source-k">' + t("選擇題", "MC") + "</span><strong>" + escapeHtml(assignment.mcSource) + "</strong></p>");
    }
    if (sourceBits.length) {
      bits.push('<div class="web-card">' +
        "<h2>" + t("題目來源", "Sources of questions") + "</h2>" +
        sourceBits.join("") +
      "</div>");
    }
    const printBtn = studentCanPrintResults(assignment)
      ? '<button type="button" class="btn" id="s-print-review">' + t("列印結果", "Print results") + "</button>"
      : "";
    const returnedOn = asgReturnedToStudent(assignment, accountStno());
    const official = officialAnswerRecs(assignment.id);
    const markRecs = latestTeacherReturnRecs(assignment.id, accountStno());
    const returnedFiles = official.concat(markRecs);
    const statusInner = [];
    statusInner.push(studentWorkStatusHtml(assignment, printBtn));
    if (asgHasMc(assignment) && asgAnswersPublished(assignment)) {
      const mine = studentLastMcScript(assignment);
      if (!mine) {
        statusInner.push('<p class="warn">' + t(
          "尚未交卷，發佈 MC 答案後交過才可看結果。",
          "You have not submitted. After MC answers are published, submit first to see results."
        ) + "</p>");
      } else {
        statusInner.push('<div class="rev-review">');
        statusInner.push("<h3>" + t("已發佈 MC 答案", "Published MC answers") + "</h3>");
        statusInner.push('<p class="hint">' + t("綠＝你選對，紅＝你選錯。每題有全班答對率。", "Green = your choice is right, red = wrong. Each item shows the class percent correct.") + "</p>");
        if (mine.late) statusInner.push('<p class="warn">' + t("這份已標為遲交。", "This script is marked late.") + "</p>");
        statusInner.push(studentReviewTableHtml(assignment, mine));
        statusInner.push("</div>");
      }
    }
    if (returnedOn && official.length) {
      statusInner.push("<h3>" + t("老師派發的答案", "Answers from the teacher") + "</h3>");
      statusInner.push(fileListHtml(official, { hideStno: true }));
    }
    bits.push('<div class="web-card">' +
      "<h2>" + t("作業狀態", "Assignment status") + "</h2>" +
      statusInner.join("") +
    "</div>");
    const mineUploads = latestStudentOriginals(
      studentOriginalRecords(assignment.id),
      STUDENT_ORIG_KEEP
    );
    const canDelete = studentCanDeleteOriginals(assignment) && mineUploads.some((f) => studentMayDeleteOriginal(assignment, f));
    if (returnedOn && markRecs.length) {
      bits.push('<div class="web-card">');
      bits.push(studentSecHeadHtml(t("你的已改卷", "Your marked script"), ""));
      bits.push('<div id="s-mark-preview" class="s-mark-preview"></div>');
      bits.push("</div>");
    } else if (!returnedOn && mineUploads.length) {
      bits.push('<div class="web-card">');
      bits.push(studentSecHeadHtml(t("你已上載的原件", "Your uploaded originals"), ""));
      bits.push('<p class="hint">' + t(
        "只保留最新 6 份。請自行備分。",
        "Only the latest 6 files are kept. Keep your own copy."
      ) + "</p>");
      bits.push(fileListHtml(mineUploads, {
        hideStno: true,
        canDelete: canDelete ? (r) => studentMayDeleteOriginal(assignment, r) : false
      }));
      if (canDelete) {
        bits.push('<p class="orig-actions"><button type="button" class="btn btn-del" id="s-del-all-orig">' +
          t("刪除全部已上載", "Delete all uploads") + "</button></p>");
      }
      bits.push("</div>");
    }
    host.innerHTML = bits.join("");
    bindFileList(host, (returnedOn ? official : mineUploads.concat(returnedFiles)), {
      onDelete: canDelete ? (id) => deleteStudentOriginals(assignment, id) : null
    });
    if ($("s-del-all-orig")) $("s-del-all-orig").onclick = () => deleteStudentOriginals(assignment, "");
    if ($("s-print-review")) $("s-print-review").onclick = () => printStudentReview();
    if ($("s-photo-ack")) $("s-photo-ack").onclick = () => ackPhotoReselect(assignment);
    maybePopupPhotoReselect(assignment);
    if (returnedOn && markRecs.length) paintReturnedMarkPreview(markRecs);
  }

  let markPreviewSeq = 0;
  async function paintReturnedMarkPreview(recs) {
    const host = $("s-mark-preview");
    const list = Array.isArray(recs) ? recs.filter(Boolean) : (recs ? [recs] : []);
    if (!host || !list.length) return;
    const seq = ++markPreviewSeq;
    host.innerHTML = '<p class="hint">' + t("正在載入已批改卷…", "Loading the marked script…") + "</p>";
    const bits = [];
    let pageOffset = 0;
    for (let i = 0; i < list.length; i++) {
      const pack = await markRecToPageHtml(list[i], { skipPull: true, pageOffset, totalRecs: list.length });
      if (seq !== markPreviewSeq) return;
      if (pack && pack.html) {
        bits.push(pack.html);
        pageOffset += pack.pageCount || 1;
      }
    }
    if (seq !== markPreviewSeq) return;
    if (!bits.length) {
      host.innerHTML = fileListHtml(list, { hideStno: true });
      bindFileList(host, list);
      return;
    }
    host.innerHTML = bits.join("");
  }

  function paintWrittenTools(assignment) {
    const show = asgHasWritten(assignment);
    const returnedOn = getRole() === "student" && asgReturnedToStudent(assignment, accountStno());
    ["s-dl-wr", "s-drop-pdf", "s-wr-pages-wrap", "t-print-wr", "t-dl-wr", "t-wr-pages"].forEach((id) => {
      if (!$(id)) return;
      const hideDrop = returnedOn && (id === "s-drop-pdf" || id === "s-dl-wr" || id === "s-wr-pages-wrap");
      $(id).hidden = !show || hideDrop;
    });
  }

  function paintMcTools(assignment) {
    const show = asgHasMc(assignment);
    const returnedOn = getRole() === "student" && asgReturnedToStudent(assignment, accountStno());
    const freezeUpload = getRole() === "student" && studentMcFrozen(assignment);
    ["s-dl-mc", "s-drop-mc", "t-print-mc", "t-dl-mc", "t-drop"].forEach((id) => {
      if (!$(id)) return;
      const hideDrop = (returnedOn && (id === "s-drop-mc" || id === "s-dl-mc")) ||
        (freezeUpload && id === "s-drop-mc");
      $(id).hidden = !show || hideDrop;
    });
  }

  const WEB_DRAFT_KEY = "htms-mc-web-draft-v1";

  function loadWebDraft() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(WEB_DRAFT_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  function saveWebDraft(draft) {
    try { sessionStorage.setItem(WEB_DRAFT_KEY, JSON.stringify(draft)); } catch {}
  }

  function webBub(prefix, values, selected, frozen) {
    return values.map((v) =>
      '<button type="button" class="web-bub' + (String(selected) === String(v) ? " on" : "") + '" data-web="' + prefix + '" data-v="' + escapeHtml(String(v)) + '"' + (frozen ? " disabled" : "") + ">" + escapeHtml(String(v)) + "</button>"
    ).join("");
  }

  function webCol(cap, prefix, values, selected) {
    return '<div class="web-col"><span class="cap">' + cap + "</span><div class=\"web-bubs\">" + webBub(prefix, values, selected) + "</div></div>";
  }

  function webSelected(prefix) {
    const on = document.querySelector('#s-web .web-bub.on[data-web="' + prefix + '"]');
    return on ? on.getAttribute("data-v") : "";
  }

  function readWebForm(n, assignment) {
    const me = getSession();
    const stno = accountStno() || [0, 1, 2, 3].map((d) => webSelected("id" + d)).join("");
    const hw = assignment ? assignmentHwCode(assignment) : "";
    const answers = [];
    for (let i = 0; i < n; i++) answers.push(webSelected("q" + i) || "");
    return {
      name: (me && me.name) || "",
      stno,
      hw,
      answers
    };
  }

  function webTypeBlockHtml(assignment) {
    if (!asgWorkType(assignment)) return "";
    return '<div class="web-meta"><div class="web-block">' +
      "<h3>" + t("作業類型", "Assignment type") + "</h3>" +
      '<p class="acct-locked">' + escapeHtml(asgTypeLabel(assignment)) + "</p>" +
      '<p class="hint">' + t("老師開作業時已選定功課／堂課／統測，不用再選。", "The teacher already set homework / classwork / uniform test. You do not choose it here.") + "</p>" +
      "</div></div>";
  }

  function persistWebForm(assignment) {
    if (!assignment || studentMcFrozen(assignment)) return;
    const cur = readWebForm(assignment.n, assignment);
    saveWebDraft({
      assignmentId: assignment.id,
      name: cur.name,
      stno: cur.stno,
      hw: cur.hw,
      answers: cur.answers
    });
  }

  function paintWebSummary(assignment) {
    const eln = $("s-web-sum");
    if (!eln || !assignment) return;
    const cur = readWebForm(assignment.n, assignment);
    const bits = [];
    const typeLab = asgTypeLabel(assignment);
    if (typeLab) bits.push(typeLab);
    if (asgHasMc(assignment)) bits.push(t("已答 ", "Answered ") + cur.answers.filter(Boolean).length + "/" + assignment.n);
    eln.textContent = bits.join("  ·  ");
  }

  function syncStudentPaperSection(assignment) {
    const paper = document.querySelector(".paper-sec");
    if (!paper) return;
    const returnedOn = getRole() === "student" && assignment && asgReturnedToStudent(assignment, accountStno());
    const show = !!(assignment && !returnedOn && (asgHasMc(assignment) || asgHasWritten(assignment)));
    paper.hidden = !show;
    if (show && ((asgHasWritten(assignment) && !asgHasMc(assignment)) || asgPaperOnly(assignment))) {
      paper.open = true;
    }
  }

  function hideStudentWebCard() {
    const host = $("s-web");
    if (!host) return;
    host.hidden = true;
    host.innerHTML = "";
  }

  function paintWebForm() {
    const host = $("s-web");
    if (!host) return;
    const assignment = selectedAssignment("s-asg");
    host.hidden = false;
    if (!assignment) {
      hideStudentWebCard();
      syncStudentPaperSection(null);
      return;
    }
    const locked = !asgOpen(assignment);
    const paperOnly = asgPaperOnly(assignment);
    const blocked = !asgStudentSubmit(assignment);
    const returnedOn = getRole() === "student" && asgReturnedToStudent(assignment, accountStno());
    const canUse = !(getRole() === "student" && !studentCanAccess(assignment, getSession()));
    const showWebMc = !!(asgHasMc(assignment) && !returnedOn && !paperOnly && canUse);
    if (!showWebMc) {
      hideStudentWebCard();
      ["s-drop-mc", "s-drop-pdf"].forEach((id) => {
        if ($(id)) $(id).classList.toggle("off", blocked || returnedOn);
      });
      syncStudentPaperSection(assignment);
      paintMcTools(assignment);
      paintWrittenTools(assignment);
      return;
    }
    let draft = loadWebDraft();
    if (draft.assignmentId && draft.assignmentId !== assignment.id) {
      draft = { name: draft.name || "", stno: draft.stno || "", hw: assignmentHwCode(assignment), answers: [] };
    }
    const me = getSession();
    const stno = accountStno() || String(draft.stno || "    ");
    const namePrefill = (me && me.name) || draft.name || "";
    const frozen = locked || blocked || studentMcFrozen(assignment);
    const mine = studentLastMcScript(assignment);
    let ans = Array.isArray(draft.answers) ? draft.answers.slice() : [];
    if (frozen && mine && Array.isArray(mine.answers)) {
      ans = mine.answers.slice();
      saveWebDraft({
        assignmentId: assignment.id,
        name: namePrefill,
        stno,
        hw: assignmentHwCode(assignment),
        answers: ans
      });
    }
    const n = assignment.n;
    const cols = Math.min(3, Math.max(1, n));
    const qRows = Math.ceil(n / cols);
    let qHtml = "";
    for (let i = 0; i < n; i++) {
      qHtml += '<div class="web-q"><span class="qn">' + (i + 1) + "</span><div class=\"web-bubs\">" + webBub("q" + i, OPTS, ans[i] || "", frozen) + "</div></div>";
    }
    host.innerHTML =
      "<h2>" + t("網頁作答（按鈕）", "Web answer sheet (buttons)") + "</h2>" +
      (studentMcLockedAfterPublish(assignment)
        ? '<p class="warn">' + t("老師已發佈 MC 答案，選擇題不能再改。", "MC answers are published. You cannot change the multiple-choice answers.") + "</p>"
        : locked ? '<p class="warn">' + t("老師已上鎖，選擇題不能再改，也不能交卷。仍可下載空白紙。", "The teacher locked this assignment. MC answers cannot be changed and you cannot submit. You may still download a blank sheet.") + "</p>" : "") +
      (frozen
        ? '<p class="hint">' + t("圓圈已凍結，只供查看。", "The circles are frozen and are for viewing only.") + "</p>"
        : '<p class="hint">' + t("點圓圈作答，再按「交卷」。不必列印。再交會另存一筆；預設計最後一次，老師可改選較早一次。", "Tap the circles, then Submit. No printing needed. Another submit saves a new attempt. The last try counts unless the teacher picks an earlier one.") + "</p>") +
      '<p class="web-sum" id="s-web-sum"></p>' +
      "<h3>" + t("選擇題", "MC items") + "</h3>" +
      '<div class="web-qs' + (frozen ? " is-locked" : "") + '" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr));grid-template-rows:repeat(' + qRows + ',auto)">' + qHtml + "</div>" +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="s-web-submit"' + (blocked || frozen ? " disabled" : "") + ">" + t("交卷", "Submit") + "</button>" +
        '<button type="button" class="btn" id="s-web-clear"' + (locked || frozen ? " disabled" : "") + ">" + t("清空答案", "Clear answers") + "</button>" +
      "</div>";
    paintWebSummary(assignment);
    ["s-drop-mc", "s-drop-pdf"].forEach((id) => {
      if ($(id)) $(id).classList.toggle("off", blocked);
    });
    host.onclick = (e) => {
      const b = e.target.closest(".web-bub");
      if (!b || !host.contains(b)) return;
      if (frozen || studentMcFrozen(assignment) || b.disabled) {
        status(studentBlockReason(assignment) || t("老師已上鎖，選擇題不能再改。", "This assignment is locked. MC answers cannot be changed."), true);
        return;
      }
      const prefix = b.getAttribute("data-web");
      const wasOn = b.classList.contains("on");
      host.querySelectorAll('.web-bub[data-web="' + prefix + '"]').forEach((x) => x.classList.remove("on"));
      if (!wasOn) b.classList.add("on");
      persistWebForm(assignment);
      paintWebSummary(assignment);
    };
    syncStudentPaperSection(assignment);
    paintMcTools(assignment);
    paintWrittenTools(assignment);
    if ($("s-web-submit")) $("s-web-submit").onclick = () => submitWebForm(assignment);
    if ($("s-web-clear")) $("s-web-clear").onclick = () => {
      if (frozen || locked || !asgOpen(assignment) || studentMcFrozen(assignment)) {
        status(t("老師已上鎖，不能清空答案。", "This assignment is locked. You cannot clear answers."), true);
        return;
      }
      if (!confirm(t("清空本題答案？", "Clear MC answers?"))) return;
      const d = loadWebDraft();
      d.answers = [];
      d.assignmentId = assignment.id;
      d.hw = assignmentHwCode(assignment);
      saveWebDraft(d);
      paintWebForm();
    };
  }

  async function submitWebForm(assignment) {
    if (!asgHasMc(assignment)) return;
    if (!assignment || studentMcFrozen(assignment)) {
      studentNotice(studentBlockReason(assignment), true);
      return;
    }
    if (!(await confirmLateStudentSubmit(assignment))) return;
    persistWebForm(assignment);
    const cur = readWebForm(assignment.n, assignment);
    const me = getSession();
    if (!me || me.stno !== cur.stno || !/^\d{4}$/.test(cur.stno)) {
      studentNotice(t("請用自己的帳戶交卷。學號已鎖定為帳戶學號。", "Submit with your own account. Class no. is locked to the account."), true);
      return;
    }
    const hwCode = assignmentHwCode(assignment);
    const hwParsed = parseHwCode(hwCode);
    const filled = cur.answers.filter(Boolean).length;
    const p = parseStno(cur.stno);
    const typeLab = asgTypeLabel(assignment);
    const msg = t("確定交卷？", "Submit now?") +
      "\n" + t("學號 ", "Class no. ") + cur.stno + (p ? "（" + p.label + "）" : "") +
      (typeLab ? "\n" + typeLab : "") +
      "\n" + t("已答 ", "Answered ") + filled + "/" + assignment.n +
      (filled < assignment.n ? t("（尚有空白）", " (some blank)") : "");
    if (!confirm(msg)) return;
    const row = {
      ok: true,
      kind: "mc",
      stno: cur.stno,
      stnoOk: true,
      stnoLabel: p ? p.label : "",
      hwCode: hwParsed ? hwParsed.code : hwCode,
      hwOk: true,
      answers: cur.answers.slice(),
      flags: [],
      assignmentId: assignment.id,
      name: cur.name
    };
    await commitMc([row], assignment, "web");
    renderApp();
  }

  function paintStudentPending(kind) {
    const files = pendingStudentFiles[kind] || [];
    const namesEl = $(kind === "written" ? "s-pdf-pending" : "s-mc-pending");
    const btn = $(kind === "written" ? "s-upload-pdf" : "s-upload-mc");
    if (namesEl) {
      namesEl.textContent = files.map((f) => f.name).join(lang === "en" ? ", " : "、");
      namesEl.hidden = !files.length;
    }
    if (btn) btn.disabled = !files.length;
  }

  function setStudentPending(kind, fileList) {
    pendingStudentFiles[kind] = [...(fileList || [])];
    paintStudentPending(kind);
  }

  function clearStudentPending(kind) {
    pendingStudentFiles[kind] = [];
    const input = $(kind === "written" ? "s-file-pdf" : "s-file-mc");
    if (input) input.value = "";
    paintStudentPending(kind);
  }

  async function startStudentPendingUpload(kind) {
    const files = pendingStudentFiles[kind] || [];
    if (!files.length) return;
    const btn = $(kind === "written" ? "s-upload-pdf" : "s-upload-mc");
    if (btn) btn.disabled = true;
    try {
      const asg = selectedAssignment("s-asg");
      const asWritten = kind === "written" || !asgHasMc(asg);
      await processMcFiles(files.slice(), asWritten ? "written" : "student-upload");
    } finally {
      paintStudentPending(kind);
    }
  }

  function bindStudent() {
    $("s-dl-mc").onclick = () => downloadSheetPdf("mc");
    $("s-dl-wr").onclick = () => downloadSheetPdf("written");
    if ($("s-wr-pages")) $("s-wr-pages").onchange = () => writtenPageCount();
    $("s-file-mc").onchange = (e) => setStudentPending("mc", e.target.files);
    $("s-file-pdf").onchange = (e) => setStudentPending("written", e.target.files);
    if ($("s-upload-mc")) $("s-upload-mc").onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      startStudentPendingUpload("mc");
    };
    if ($("s-upload-pdf")) $("s-upload-pdf").onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      startStudentPendingUpload("written");
    };
    if ($("s-asg")) {
      $("s-asg").onchange = () => {
        lastAssignmentId = $("s-asg").value;
        highlightDueItem($("s-asg").value);
        paintWebForm();
        paintStudentReview(selectedAssignment("s-asg"));
        paintMcTools(selectedAssignment("s-asg"));
        paintWrittenTools(selectedAssignment("s-asg"));
      };
    }
    if ($("s-refresh")) $("s-refresh").onclick = () => refreshCloud();
    if ($("s-report")) $("s-report").onclick = () => printStudentScoreReport();
    if ($("s-ledger")) $("s-ledger").onclick = () => {
      studentLedgerOpen = !studentLedgerOpen;
      paintStudentLedger();
      const host = $("s-ledger-box");
      if (studentLedgerOpen && host && host.scrollIntoView) host.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    ["s-drop-mc", "s-drop-pdf"].forEach((id) => {
      const z = $(id);
      z.ondragover = (e) => { e.preventDefault(); z.classList.add("over"); };
      z.ondragleave = () => z.classList.remove("over");
      z.ondrop = (e) => {
        e.preventDefault();
        z.classList.remove("over");
        setStudentPending(id === "s-drop-pdf" ? "written" : "mc", e.dataTransfer.files);
      };
    });
  }

  function renderTeacher() {
    const box = $("app-teacher");
    const tabs = [
      ["work", t("作業與答案", "Assignment & Key")],
      ["print", t("列印作答紙", "Print Answer Sheets")],
      ["scan", t("上載批改", "Scan & Mark")],
      ["scores", t("學生呈交與成績", "Student Submissions and Results")],
      ["students", t("學生", "Students")]
    ];
    if (canManageTeachers()) tabs.push(["teachers", t("老師", "Teachers")]);
    if (teacherTab === "teachers" && !canManageTeachers()) teacherTab = "students";
    box.innerHTML =
      '<div class="tabs">' + tabs.map(([id, lab]) =>
        '<button type="button" data-tab="' + id + '"' + (teacherTab === id ? ' class="active"' : "") + ">" + lab + "</button>"
      ).join("") + "</div>" +
      '<div id="t-panel"></div>';
    box.querySelector(".tabs").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      teacherTab = b.dataset.tab;
      renderTeacher();
    };
    if (teacherTab === "work") renderWork($("t-panel"));
    else if (teacherTab === "students") renderStudents($("t-panel"));
    else if (teacherTab === "teachers") renderTeachers($("t-panel"));
    else if (teacherTab === "print") renderPrint($("t-panel"));
    else if (teacherTab === "scan") renderScan($("t-panel"));
    else if (teacherTab === "profile") renderTeacherProfile($("t-panel"));
    else renderScores($("t-panel"));
    if ($("btn-profile")) $("btn-profile").classList.toggle("on", teacherTab === "profile");
  }

  function renderWork(panel) {
    panel.innerHTML =
      '<label>' + t("學校名稱", "School name") + '<input id="t-school" type="text" value="' + escapeHtml(state.schoolName || "HTMS") + '"></label>' +
      teacherAsgPickerHtml(t("現有作業", "Assignments"), { withNew: true }) +
      '<p class="hint">' + t("請先選年級，才列出該年級作業。再點一列，在下方上鎖、發佈答案、發還或刪除。", "Choose a form first to list that form’s assignments. Tap a row to lock, publish, return or delete below.") + "</p>" +
      '<div class="asg-roster" id="t-asg-roster"></div>' +
      '<div class="card" id="t-asg-form"></div>' +
      '<p class="hint">' + t("學生看到的是雲端作業。新增或儲存後須顯示「已同步到雲端」，學生再按「重新整理作業」。紙本掃描批改只需這部電腦。", "Students see the cloud list. After New / Save you should see “Synced”. Students then tap Refresh assignments. Paper scans stay on this computer.") + "</p>" +
      '<p class="hint">' + (syncNote || "") + "</p>";
    $("t-school").onchange = () => {
      state.schoolName = $("t-school").value.trim() || "HTMS";
      saveState(state);
      pushRemote("saveMeta", { schoolName: state.schoolName });
    };
    $("t-new").onclick = () => createNewAssignment();
    bindTeacherAsgFilters(() => renderWork(panel));
    bindAsgSelect(() => { fillAsgForm(); paintRoster(); });
    fillAsgForm();
    function paintRoster() {
      const box = $("t-asg-roster");
      if (!box) return;
      readTeacherAsgFilters();
      if (!teacherAsgForm) {
        box.innerHTML = "<p class='hint'>" + t("請先選年級。選了才顯示該年級的作業，避免全部混在一起。", "Choose a form first. The list then shows only that form, instead of every assignment at once.") + "</p>";
        return;
      }
      if (!ownTeacherAssignments().length) {
        box.innerHTML = "";
        return;
      }
      const list = teacherAssignmentList(true);
      if (!list.length) {
        box.innerHTML = "<p class='hint'>" + t("這個年級／科目／類型沒有作業。可改篩選或按「新增作業」。", "No assignment for this form / subject / type. Change the filters or tap New assignment.") + "</p>";
        return;
      }
      box.innerHTML = list.map((a) => {
        const on = !!lastAssignmentId && a.id === lastAssignmentId;
        const flags = ['<span class="badge ' + asgBadgeClass(a) + '">' + asgLockLabel(a) + "</span>"];
        if (asgAnswersPublished(a)) flags.push('<span class="badge key">' + t("已發答案", "Key out") + "</span>");
        if (asgScriptsReturned(a)) flags.push('<span class="badge back">' + t("已發還", "Returned") + "</span>");
        return '<div class="asg-row' + (on ? " on" : "") + '" data-id="' + escapeHtml(a.id) + '">' +
          '<span class="ttl">' + escapeHtml(a.title || t("未命名", "Untitled")) +
            '<span class="asg-meta">' + escapeHtml(asgShortMeta(a)) + "</span></span>" +
          '<span class="asg-flags">' + flags.join("") + "</span></div>";
      }).join("");
      box.onclick = (e) => {
        const row = e.target.closest(".asg-row");
        if (!row) return;
        teacherDraftAsg = null;
        lastAssignmentId = row.getAttribute("data-id");
        if ($("t-asg")) $("t-asg").value = lastAssignmentId;
        fillAsgForm();
        paintRoster();
      };
    }
    paintRoster();
    function fillAsgForm() {
      const form = $("t-asg-form");
      readTeacherAsgFilters();
      if (!teacherAsgForm && !teacherDraftAsg) {
        form.innerHTML = "<p class='hint'>" + t("請先選年級，才顯示該年級的作業設定。", "Choose a form first to open that form’s assignment settings.") + "</p>";
        return;
      }
      const asg = selectedAssignment("t-asg");
      if (!asg) {
        form.innerHTML = "<p class='hint'>" + t("按「新增作業」開始。", "Click New assignment to start.") + "</p>";
        return;
      }
      const opened = asgOpen(asg);
      const paper = asgPaperOnly(asg);
      const overdue = opened && asgDeadlinePassed(asg);
      const barCls = !opened ? "locked" : overdue ? "locked" : paper ? "paper" : "opened";
      const barHint = !opened
        ? t("學生不能交卷。老師仍可列印、上載已改卷、掃描和看成績。", "Students cannot submit. You can still print, upload marked scripts, scan and view scores.")
        : overdue
          ? t("已過繳交期限，作業已自動上鎖。學生仍可繳交，系統會標為遲交；老師可能扣分或不批改。按「上鎖，停止提交」才會完全關閉。", "The deadline has passed, so this is auto-locked. Students may still submit; those scripts are marked late. Tap Lock submissions to close it fully.")
          : paper
          ? t("學生只可列印空白紙，不能網上交或上載，避免同學冒認。收回紙後可在此上載已改卷，或到「上載批改」掃描。", "Students may only print a blank sheet. No web submit or upload, so classmates cannot submit for them. Collect the papers, then upload marked scripts here or scan them under Scan & Mark.")
          : t("學生可用網頁或上載交卷。老師掃描與發還上載不受影響。", "Students may submit on the page or by upload. Teacher scans and return uploads still work.");
      const returnRecs = assignmentFileRecords(asg.id).filter((f) => isTeacherReturnSource(f.source) || isOfficialAnswerSource(f.source));
      const officialRecs = officialAnswerRecs(asg.id);
      const lockHtml = asg._draft
        ? '<p class="hint">' + t("上一份已發佈。請填下一份，再按「儲存作業」。", "The last assignment is published. Fill the next one, then tap Save assignment.") + "</p>"
        : '<div class="lock-bar ' + barCls + '">' +
          "<div class='lock-bar-head'><b>" + asgLockLabel(asg) + "</b><div class='hint'>" + barHint + "</div></div>" +
          '<div class="lock-bar-actions">' +
            '<button type="button" class="btn" id="a-paper">' +
              (paper ? t("准網上交", "Allow online") : t("改為只收紙本", "Paper only")) +
            "</button>" +
            '<button type="button" class="btn" id="a-lock">' +
              (opened ? t("上鎖，停止提交", "Lock submissions") : t("解鎖，開放提交", "Unlock submissions")) +
            "</button>" +
            '<button type="button" class="btn" id="a-keypub">' +
              (asgAnswersPublished(asg) ? t("收回 MC 答案", "Hide MC answers") : t("發佈 MC 答案", "Publish MC answers")) +
            "</button>" +
            '<button type="button" class="btn" id="a-return">' +
              (asgScriptsReturned(asg) ? t("收回已改卷", "Recall marked scripts") : t("發還已改卷", "Return marked scripts")) +
            "</button>" +
            '<button type="button" class="btn" id="a-return-up">' + t("上載已改學生卷", "Upload marked student scripts") + "</button>" +
            '<button type="button" class="btn" id="a-official-up">' + t("上載全班答案卷", "Upload class answer script") + "</button>" +
            '<input id="a-return-file" type="file" accept="' + SHEET_ACCEPT + '" multiple hidden>' +
            '<input id="a-official-file" type="file" multiple hidden>' +
          "</div>" +
          '<p class="hint lock-bar-hint">' + t("「上載已改學生卷」按學號入帳，每人可多頁。「上載全班答案卷」全班同一份。按「發還已改卷」後，學生看到全班答案卷（如有）及自己已批改卷的全部頁。", "Upload marked student scripts by class no. (several pages each). Upload one class answer script for everyone. After Return marked scripts, each student sees the class script (if any) plus every page of their marked script.") +
            (returnRecs.length ? t(" 已入帳 ", " Filed ") + returnRecs.length + t(" 份。", ".") : "") +
            (officialRecs.length ? t(" 全班答案卷 ", " Class answer ") + officialRecs.length + t(" 份。", ".") : "") +
          "</p>" +
          (officialRecs.length ? '<div class="stu-orig">' + fileListHtml(officialRecs, { hideStno: true, canDelete: true }) + "</div>" : "") +
        "</div>";
      form.innerHTML = lockHtml +
        '<label class="chk"><input id="a-paper-chk" type="checkbox"' + (paper ? " checked" : "") + "> " +
          t("只收老師掃描（統測建議開）。學生只可列印，不能網上交，以免同學冒認學號。", "Paper only — recommended for tests. Students may print, but cannot submit online, so classmates cannot use another student’s number.") +
        "</label>" +
        '<label>' + t("標題", "Title") + '<input id="a-title" type="text" value="' + escapeHtml(asg.title) + '"></label>' +
        '<label>' + t("截止日期（可選）", "Deadline (optional)") +
          '<input id="a-deadline" type="datetime-local" value="' + escapeHtml(deadlineToLocalInput(asgDeadlineIso(asg))) + '"></label>' +
        '<p class="hint">' + t("到期後作業會自動上鎖。學生仍可繳交，但會先看到警告，該次會標為遲交。留空則不顯示倒計時。", "After the deadline the assignment auto-locks. Students may still submit after a warning; those attempts are marked late. Leave blank for no countdown.") + "</p>" +
        '<div class="asg-wa">' +
          '<p class="hint">' + t("「尚餘時間」按當下距離截止來寫提示，並帶上已填的題目來源。也可另開「現已到期」。系統不會自動群發。", "Time left uses the gap from now until the deadline, and includes any question sources you filled in. You can also open a now-due note. The site does not send it automatically.") + "</p>" +
          '<div class="actions">' +
            '<button type="button" class="btn" id="a-wa-soon">' + t("WhatsApp：尚餘時間", "WhatsApp: time left") + "</button>" +
            '<button type="button" class="btn" id="a-wa-copy-soon">' + t("複製此提示", "Copy this reminder") + "</button>" +
            '<button type="button" class="btn" id="a-wa-due">' + t("WhatsApp：現已到期", "WhatsApp: now due") + "</button>" +
            '<button type="button" class="btn" id="a-wa-copy-due">' + t("複製此提示", "Copy this reminder") + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="field-pair">' +
          '<label>' + t("年級", "Form") + '<select id="a-form">' +
            '<option value=""' + (asgForm(asg) ? "" : " selected") + ">" + t("請選年級", "Choose form") + "</option>" +
            teacherAllowedForms().map((f) => '<option value="' + f.id + '"' + (asgForm(asg) === f.id ? " selected" : "") + ">" + t(f.zh, f.en) + "</option>").join("") +
          "</select></label>" +
          '<label>' + t("科目", "Subject") + '<select id="a-subj">' +
            assignmentSubjectOptionsHtml(asg) +
          "</select></label>" +
        "</div>" +
        '<p class="hint">' + t("只有該年級、並在註冊時選了此科目的學生看得到交卷頁。", "Only students in this form who registered for this subject can open the submission page.") + "</p>" +
        '<div class="field-pair">' +
          '<label>' + t("類型（可選）", "Type (optional)") + '<select id="a-wtype">' +
            '<option value=""' + (asgWorkType(asg) ? "" : " selected") + ">" + t("（不選）", "—") + "</option>" +
            WORK_TYPES.map((w) => '<option value="' + w.id + '"' + (asgWorkType(asg) === w.id ? " selected" : "") + ">" + t(w.zh, w.en) + "</option>").join("") +
          "</select></label>" +
          '<label>' + t("編號（可選，0–99，紙本如 H03）", "Number (optional, 0–99, e.g. H03)") +
            '<input id="a-wno" type="number" min="0" max="99" value="' + (asgWorkNo(asg) == null ? "" : asgWorkNo(asg)) + '"></label>' +
        "</div>" +
        '<p class="hint">' + t("可留空。填了之後學生網頁交卷會自動記入此類型，不用再選功課／堂課／統測。", "Optional. If you set them, the web form records this type automatically. Students do not choose homework / classwork / uniform test.") + "</p>" +
        '<label class="chk"><input id="a-submit-only" type="checkbox"' + (asgSubmissionOnly(asg) ? " checked" : "") + "> " +
          t("只計算已提交，不設分數。", "Count submission only, with no score.") +
        "</label>" +
        '<p class="hint">' + t("學生交了就記為已交。這份不計分數、百分比或平均。選擇題和長題仍可交。", "A submission is recorded as handed in. This assignment has no mark, percent, or average. Students can still hand in MC or written work.") + "</p>" +
        '<div class="asg-sec">' +
          "<h3>" + t("選擇題 MC", "Multiple choice") + "</h3>" +
          '<label class="chk"><input id="a-mc" type="checkbox"' + (asgHasMc(asg) ? " checked" : "") + "> " +
            t("這份有選擇題。", "This assignment has MCQ.") +
          "</label>" +
          '<p class="hint">' + t("開了之後學生用網頁或答題紙交 MC。取消勾選則只出長題。", "Students submit MC on the web form or the printed sheet. Uncheck for written-only.") + "</p>" +
          '<div id="a-mc-box"' + (asgHasMc(asg) ? "" : " hidden") + ">" +
            '<label>' + t("MC 題來源（如：書 P.13，或 2017/DSE/I/44）", "MC source (e.g. Book p.13, or 2017/DSE/I/44)") +
              '<textarea id="a-mc-src" rows="4" maxlength="800" placeholder="' + t("書 P.13", "Book p.13") + '">' + escapeHtml(asg.mcSource || "") + "</textarea></label>" +
            '<label>' + t("題數（最多 60）", "Number of questions (max 60)") + '<input id="a-n" type="number" min="1" max="60" value="' + asg.n + '"></label>' +
            '<label>' + t("每題 MC 預設佔分", "Default marks per MC item") + '<input id="a-mk-each" type="number" min="0" max="20" step="0.5" value="' + escapeHtml(asg.mcMarkEach != null ? asg.mcMarkEach : 1) + '"></label>' +
            '<p class="hint">' + t("可在下面改個別題的佔分。標準答案仍按對錯計，再乘該題佔分。", "You can change marks for single items below. The key still marks right/wrong, then multiplies by that item’s marks.") + "</p>" +
            '<div class="mk-grid" id="a-mark-grid"></div>' +
            '<label>' + t("標準答案（可貼 ABCDA… 或 1A 2C）", "Answer key (paste ABCDA… or 1A 2C)") +
              '<textarea id="a-key" rows="3">' + escapeHtml(keyToText(asg)) + "</textarea></label>" +
            '<div class="key-grid" id="a-key-grid"></div>' +
          "</div>" +
        "</div>" +
        '<div class="asg-sec">' +
          "<h3>" + t("長題／作答紙", "Written / long questions") + "</h3>" +
          '<label class="chk"><input id="a-written" type="checkbox"' + (asgHasWritten(asg) ? " checked" : "") + "> " +
            t("這份有長題。開了之後學生要交 written sheet，成績會加 MC + 長題分。", "This assignment has written work. Students upload the written sheet. Results add MC + written marks.") +
          "</label>" +
          '<div id="a-written-box">' +
            '<label>' + t("長題題數（1–20）", "Written items (1–20)") +
              '<input id="a-wn" type="number" min="1" max="' + WRITTEN_ITEM_MAX + '" value="' + editorWrittenCount(asg) + '"></label>' +
            '<div id="a-wscheme" class="wscheme"></div>' +
            '<p class="hint">' + t(
              "每列是一題的分數。同一題號可加小分題，例如題號 1、小分題 a、分數 4，以及 1、b、6，再加 2、留空、10。有填分數時，長題滿分等於各項之和。全部留空則仍用下面的滿分。",
              "Each row is one question’s marks. The same number can have a part, for example Q no. 1, part a, 4 marks, then 1, b, 6, then 2, blank, 10. When any mark is filled, full marks equal the sum. Leave every mark blank to keep the full-marks figure below."
            ) + "</p>" +
            '<label>' + t("長題來源", "Written source") +
              '<textarea id="a-wsrc" rows="3" maxlength="800" placeholder="' + t("書 P.20 / 工作紙", "Book p.20 / worksheet") + '">' + escapeHtml(asg.writtenSource || "") + "</textarea></label>" +
            '<label>' + t("長題滿分（1–100）", "Written full marks (1–100)") + '<input id="a-wmax" type="number" min="1" max="100" value="' + writtenMaxOf(asg) + '"></label>' +
            '<p class="hint" id="a-wmax-note"></p>' +
            '<p class="hint">' + t("改卷後請在作答紙首頁右側評分欄塗總分（百／十／個，0–100），再上載已改 PDF。亦可在成績頁手輸入。有佔分時，卷面會印出題號，分數圓圈仍是總分。", "After marking, fill the total (100s / 10s / 1s, 0–100) in the marks column on page 1, then upload the marked PDF. You can also type the mark on Results. When a mark scheme is set, the sheet prints the question labels; the bubbles stay one total.") + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="actions">' +
          '<button type="button" class="btn primary" id="a-save">' + t("儲存作業", "Save assignment") + "</button>" +
          (canDeleteAssignment(asg)
            ? '<button type="button" class="btn danger" id="a-del">' + t("刪除作業", "Delete") + "</button>"
            : '<p class="hint">' + t("只有建立這份作業的老師可以刪除。", "Only the teacher who created this assignment can delete it.") + "</p>") +
        "</div>";
      drawKeyGrid(asg);
      drawMarkGrid(asg);
      if ($("a-mc")) {
        $("a-mc").onchange = () => {
          asg.hasMc = !!$("a-mc").checked;
          if ($("a-mc-box")) $("a-mc-box").hidden = !asg.hasMc;
        };
      }
      $("a-written").onchange = () => {
        asg.hasWritten = !!$("a-written").checked;
      };
      if ($("a-form") && $("a-subj")) {
        $("a-form").onchange = () => fillAssignmentSubjectSelect($("a-subj"), $("a-form").value, $("a-subj").value);
      }
      ["a-mc-src", "a-n", "a-mk-each", "a-key"].forEach((id) => {
        const box = $(id);
        if (!box) return;
        box.addEventListener("input", () => {
          if ($("a-mc") && !$("a-mc").checked) {
            $("a-mc").checked = true;
            asg.hasMc = true;
            if ($("a-mc-box")) $("a-mc-box").hidden = false;
          }
        });
      });
      ["a-wn", "a-wsrc", "a-wmax"].forEach((id) => {
        const box = $(id);
        if (!box) return;
        box.addEventListener("input", () => {
          if ($("a-written") && !$("a-written").checked) $("a-written").checked = true;
        });
      });
      if ($("a-mk-each")) $("a-mk-each").onchange = () => {
        asg.mcMarkEach = Math.max(0, Number($("a-mk-each").value) || 1);
        asg.mcMarks = [];
        drawMarkGrid(asg);
      };
      bindAsgWhatsApp(asg);
      if ($("a-lock")) $("a-lock").onclick = () => toggleAssignmentLock(asg);
      if ($("a-paper")) $("a-paper").onclick = () => toggleAssignmentPaper(asg);
      if ($("a-paper-chk")) {
        $("a-paper-chk").onchange = () => {
          if (asg._draft) {
            asg.paperOnly = !!$("a-paper-chk").checked;
            return;
          }
          toggleAssignmentPaper(asg);
        };
      }
      if ($("a-keypub")) $("a-keypub").onclick = () => toggleAssignmentFlag(asg, "answersPublished");
      if ($("a-return")) $("a-return").onclick = () => toggleAssignmentFlag(asg, "scriptsReturned");
      if ($("a-return-up")) $("a-return-up").onclick = () => { if ($("a-return-file")) $("a-return-file").click(); };
      if ($("a-official-up")) $("a-official-up").onclick = () => { if ($("a-official-file")) $("a-official-file").click(); };
      if ($("a-return-file")) {
        $("a-return-file").onchange = (e) => {
          const list = Array.from(e.target.files || []);
          e.target.value = "";
          processReturnScriptFiles(list);
        };
      }
      if ($("a-official-file")) {
        $("a-official-file").onchange = (e) => {
          const list = Array.from(e.target.files || []);
          e.target.value = "";
          processOfficialAnswerFiles(list);
        };
      }
      bindFileList(form, officialRecs, {
        onDelete: (id) => deleteOfficialAnswerFile(asg, id)
      });
      if ($("a-wn")) {
        $("a-wn").oninput = () => {
          if ($("a-written") && !$("a-written").checked) $("a-written").checked = true;
          if (writtenCountFromInput()) paintWrittenScheme(asg);
        };
        $("a-wn").onchange = () => {
          $("a-wn").value = String(clampWrittenCount($("a-wn").value, 1));
          paintWrittenScheme(asg);
        };
      }
      paintWrittenScheme(asg);
      if ($("a-n")) $("a-n").onchange = () => {
        const n = Math.max(1, Math.min(60, Number($("a-n").value) || 10));
        $("a-n").value = n;
        asg.n = n;
        if (!Array.isArray(asg.key)) asg.key = [];
        while (asg.key.length < n) asg.key.push("");
        asg.key = asg.key.slice(0, n);
        if (Array.isArray(asg.mcMarks)) asg.mcMarks = asg.mcMarks.slice(0, n);
        drawKeyGrid(asg);
        drawMarkGrid(asg);
      };
      if ($("a-key")) $("a-key").onchange = () => {
        asg.key = parseKey($("a-key").value, asg.n);
        drawKeyGrid(asg);
      };
      $("a-save").onclick = () => saveAsgFromForm(asg);
      if ($("a-del")) $("a-del").onclick = () => deleteAssignmentWithConfirm(asg);
    }
  }

  function drawMarkGrid(asg) {
    const g = $("a-mark-grid");
    if (!g) return;
    const marks = mcMarkList(asg);
    g.innerHTML = marks.map((m, i) =>
      '<label class="mk">Q' + (i + 1) + '<input data-mk="' + i + '" type="number" min="0" max="20" step="0.5" value="' + m + '"></label>'
    ).join("");
  }

  function readMarkGrid(n, fallback) {
    const fb = Number.isFinite(Number(fallback)) ? Number(fallback) : 1;
    const out = [];
    for (let i = 0; i < n; i++) {
      const inp = document.querySelector('#a-mark-grid input[data-mk="' + i + '"]');
      const v = inp ? Number(inp.value) : fb;
      out.push(Number.isFinite(v) && v >= 0 ? v : fb);
    }
    return out;
  }

  function drawKeyGrid(asg) {
    const g = $("a-key-grid");
    if (!g) return;
    g.innerHTML = "";
    for (let i = 0; i < asg.n; i++) {
      const row = el("div", "key-row");
      row.innerHTML = '<span>Q' + (i + 1) + "</span>";
      OPTS.forEach((o) => {
        const b = el("button", "opt" + (asg.key[i] === o ? " on" : ""));
        b.type = "button";
        b.textContent = o;
        b.onclick = () => {
          asg.key[i] = asg.key[i] === o ? "" : o;
          $("a-key").value = keyToText(asg);
          drawKeyGrid(asg);
        };
        row.appendChild(b);
      });
      g.appendChild(row);
    }
  }

  function editorWrittenCount(asg) {
    const parts = writtenPartsOf(asg);
    if (parts.length) return clampWrittenCount(parts.length, 1);
    return clampWrittenCount(asg && asg.writtenN, 1);
  }

  function legacyWrittenRows(asg) {
    const n = clampWrittenCount(asg && asg.writtenN, 1);
    const each = Number(asg && asg.writtenEach);
    const fb = Number.isFinite(each) && each > 0 ? each : 0;
    const custom = Array.isArray(asg && asg.writtenMarks) ? asg.writtenMarks : [];
    const out = [];
    for (let i = 0; i < n; i++) {
      const v = Number(custom[i]);
      out.push({
        q: String(i + 1),
        sub: "",
        marks: Number.isFinite(v) && v >= 0 ? Math.min(100, Math.round(v * 10) / 10) : fb
      });
    }
    return out;
  }

  function editorWrittenRows(asg) {
    const parts = writtenPartsOf(asg);
    if (parts.length) return parts.slice();
    return legacyWrittenRows(asg);
  }

  function writtenCountFromInput() {
    const box = $("a-wn");
    if (!box) return 0;
    const raw = String(box.value || "").trim();
    if (!/^\d+$/.test(raw)) return 0;
    const n = Number(raw);
    if (n < 1 || n > WRITTEN_ITEM_MAX) return 0;
    return n;
  }

  function readWrittenSchemeRows() {
    const host = $("a-wscheme");
    if (!host) return [];
    return [...host.querySelectorAll(".wscheme-row")].slice(0, WRITTEN_ITEM_MAX).map((row, i) => {
      const qInp = row.querySelector("[data-wq]");
      const subInp = row.querySelector("[data-wsub]");
      const mkInp = row.querySelector("[data-wmarks]");
      const marks = Number(mkInp && mkInp.value);
      return {
        q: cleanQuestionNo(qInp && qInp.value, i + 1),
        sub: cleanPartLabel(subInp && subInp.value),
        marks: Number.isFinite(marks) && marks >= 0 ? Math.min(100, Math.round(marks * 10) / 10) : 0
      };
    });
  }

  function syncWrittenFullMarks() {
    const box = $("a-wmax");
    if (!box) return;
    const sum = readWrittenSchemeRows().reduce((p, r) => p + (Number(r.marks) || 0), 0);
    const note = $("a-wmax-note");
    if (sum > 0) {
      const shown = Math.min(100, Math.round(sum * 10) / 10);
      box.value = String(shown);
      box.readOnly = true;
      if (note) {
        note.textContent = sum > 100
          ? t("各項之和 " + fmtMark(sum) + "。作答紙總分欄最高 100。", "Sum of the parts: " + fmtMark(sum) + ". The sheet total column stops at 100.")
          : t("各項之和 " + fmtMark(sum) + "。", "Sum of the parts: " + fmtMark(sum) + ".");
      }
    } else {
      box.readOnly = false;
      if (note) note.textContent = t("未填各題分數時，沿用這個滿分。", "With no per-question marks, this full-marks figure is used.");
    }
  }

  function paintWrittenScheme(asg) {
    const host = $("a-wscheme");
    if (!host) return;
    const n = writtenCountFromInput() || editorWrittenCount(asg);
    let rows = readWrittenSchemeRows();
    if (!rows.length) rows = editorWrittenRows(asg).slice();
    while (rows.length < n) rows.push({ q: String(rows.length + 1), sub: "", marks: 0 });
    if (rows.length > n) rows = rows.slice(0, n);
    const qLab = t("題號", "Q no.");
    const subLab = t("小分題", "Part");
    const mkLab = t("分數", "Marks");
    host.innerHTML =
      '<div class="wscheme-head"><span>' + qLab + "</span><span>" + subLab + "</span><span>" + mkLab + "</span></div>" +
      rows.map((row) =>
        '<div class="wscheme-row">' +
          '<input data-wq type="text" maxlength="6" inputmode="numeric" aria-label="' + escapeHtml(qLab) + '" value="' + escapeHtml(row.q) + '">' +
          '<input data-wsub type="text" maxlength="4" aria-label="' + escapeHtml(subLab) + '" placeholder="a" value="' + escapeHtml(row.sub) + '">' +
          '<input data-wmarks type="number" min="0" max="100" step="0.5" aria-label="' + escapeHtml(mkLab) + '" value="' + escapeHtml(row.marks) + '">' +
        "</div>"
      ).join("");
    host.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("input", () => {
        if ($("a-written") && !$("a-written").checked) $("a-written").checked = true;
        syncWrittenFullMarks();
      });
    });
    syncWrittenFullMarks();
  }

  function keyToText(asg) {
    const key = asg.key || [];
    if (key.every((k) => k)) return key.join("");
    return key.map((k, i) => (k ? (i + 1) + k : "")).filter(Boolean).join(" ");
  }

  function parseKey(text, n) {
    const raw = String(text || "").toUpperCase().replace(/[^A-D0-9\s,]/g, "");
    const key = Array(n).fill("");
    const compact = raw.replace(/[^A-D]/g, "");
    if (compact.length === n) {
      for (let i = 0; i < n; i++) key[i] = compact[i];
      return key;
    }
    const re = /(\d+)\s*([A-D])/g;
    let m;
    while ((m = re.exec(raw))) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < n) key[i] = m[2];
    }
    if (key.some(Boolean)) return key;
    for (let i = 0; i < Math.min(n, compact.length); i++) key[i] = compact[i];
    return key;
  }

  async function toggleAssignmentLock(asg) {
    if (!asg || rejectForeignAssignment(asg)) return;
    asg.open = !asgOpen(asg);
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    status(t("正在同步上鎖狀態…", "Saving lock state…"));
    const remote = await pushRemote("upsertAssignment", { assignment: asg });
    applySyncResult(remote, asg);
    if (cloudSynced(remote)) {
      status(asgOpen(asg)
        ? t("已解鎖並同步。學生可交卷。", "Unlocked and synced. Students may submit.")
        : t("已上鎖並同步。學生不能再交。", "Locked and synced. Students cannot submit."));
    }
    renderApp();
  }

  async function setCountedTry(asg, stno, subId) {
    if (!asg || !stno || rejectForeignAssignment(asg)) return;
    const key = normalizeStno(stno) || String(stno);
    if (!asg.countedTries || typeof asg.countedTries !== "object" || Array.isArray(asg.countedTries)) {
      asg.countedTries = {};
    }
    const next = Object.assign({}, asg.countedTries);
    if (!subId) delete next[key];
    else next[key] = String(subId);
    asg.countedTries = next;
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    if (isLocalUiPreview()) return true;
    status(t("正在保存計分選擇…", "Saving which try counts…"));
    const remote = await pushRemote("upsertAssignment", { assignment: asg });
    applySyncResult(remote, asg);
    if (cloudSynced(remote)) {
      status(subId
        ? t("已用選定的一次計分，並同步。", "Counted try saved and synced.")
        : t("已改回跟最後一次計分，並同步。", "Now following the last try. Synced."));
    }
  }

  function normalizeMcAnswers(raw, n) {
    const out = [];
    const want = Math.max(1, Math.min(60, n || 15));
    for (let i = 0; i < want; i++) {
      const a = String((raw && raw[i]) || "").toUpperCase();
      out.push(a === "A" || a === "B" || a === "C" || a === "D" || a === "*" ? a : "");
    }
    return out;
  }

  function setPhotoReselectAlert(asg, stno, tryId) {
    const key = normalizeStno(stno) || String(stno || "");
    if (!asg || !key) return;
    const next = Object.assign(
      {},
      (asg.photoReselects && typeof asg.photoReselects === "object" && !Array.isArray(asg.photoReselects))
        ? asg.photoReselects
        : {}
    );
    next[key] = { at: new Date().toISOString(), tryId: String(tryId || ""), seen: false };
    asg.photoReselects = next;
  }

  async function recToSheetFile(rec) {
    const blob = await storedFileBlob(rec);
    if (!blob) return null;
    const name = rec.fileName || "sheet.jpg";
    const type = blob.type || rec.mime || (/\.pdf$/i.test(name) ? "application/pdf" : "image/jpeg");
    return new File([blob], name, { type: type || "application/octet-stream" });
  }

  async function readAnswersFromRecs(asg, recs) {
    let best = null;
    let bestQ = -1000;
    for (let i = 0; i < (recs || []).length; i++) {
      const file = await recToSheetFile(recs[i]);
      if (!file) continue;
      let canvases;
      try {
        canvases = await fileToCanvases(file);
      } catch {
        continue;
      }
      for (let p = 0; p < canvases.length; p++) {
        const read = readSheetAuto(canvases[p], { n: asg.n, forceKind: "mc" });
        const q = readFillScore(read, asg.n);
        if (q > bestQ) {
          best = read;
          bestQ = q;
        }
      }
    }
    return best;
  }

  async function applyTeacherMcAnswers(asg, tryId, answers, opts) {
    if (!asg || !tryId || rejectForeignAssignment(asg)) return false;
    const sub = (state.mcSubmissions || []).find((s) => s && s.id === tryId);
    if (!sub) {
      status(t("找不到這次交卷。", "Could not find this try."), true);
      return false;
    }
    const next = normalizeMcAnswers(answers, asg.n);
    const g = gradeAnswers(next, asg.key, mcMarkList(asg));
    const keep = (sub.flags || []).filter((f) => !/^q\d+:/.test(String(f)));
    next.forEach((a, i) => {
      if (a === "*") keep.push("q" + (i + 1) + ":multi");
      else if (!a) keep.push("q" + (i + 1) + ":blank");
    });
    sub.answers = next;
    sub.score = g.score;
    sub.max = g.max;
    sub.flags = keep;
    if (opts && opts.manual) {
      sub.source = "teacher-manual";
      sub.teacherCorrected = true;
      sub.correctedAt = new Date().toISOString();
    } else if (opts && opts.teacherCorrected) {
      sub.teacherCorrected = true;
      sub.correctedAt = new Date().toISOString();
    }
    upsertMc(state, sub);
    saveState(state);
    if (!isLocalUiPreview()) {
      const remote = await pushRemote("submitMcBatch", { assignmentId: asg.id, submissions: [sub] });
      if (!cloudSynced(remote)) {
        status(t("未能同步改卷。請檢查網絡後再試。", "Could not sync the corrected script. Check the network and try again."), true);
        return false;
      }
    }
    if (opts && opts.notifyStudent) setPhotoReselectAlert(asg, sub.stno, sub.id);
    await setCountedTry(asg, sub.stno, sub.id);
    return true;
  }

  async function createTeacherManualMc(asg, stno, answers) {
    if (!asg || !stno || rejectForeignAssignment(asg)) return false;
    const next = normalizeMcAnswers(answers, manualMcQuestionCount(asg, answers));
    const g = gradeAnswers(next, asg.key, mcMarkList(asg));
    const flags = [];
    next.forEach((a, i) => {
      if (a === "*") flags.push("q" + (i + 1) + ":multi");
      else if (!a) flags.push("q" + (i + 1) + ":blank");
    });
    const sub = {
      id: uid(),
      assignmentId: asg.id,
      stno: String(stno),
      name: lookupName(stno) || "",
      answers: next,
      score: g.score,
      max: g.max,
      flags,
      source: "teacher-manual",
      teacherCorrected: true,
      correctedAt: new Date().toISOString(),
      at: new Date().toISOString()
    };
    upsertMc(state, sub);
    saveState(state);
    if (!isLocalUiPreview()) {
      const remote = await pushRemote("submitMcBatch", { assignmentId: asg.id, submissions: [sub] });
      if (!cloudSynced(remote)) {
        status(t("未能同步改卷。請檢查網絡後再試。", "Could not sync the corrected script. Check the network and try again."), true);
        return false;
      }
    }
    await setCountedTry(asg, stno, sub.id);
    return true;
  }

  async function saveManualMcFromEditor(asg, root) {
    const stno = (root && root.getAttribute("data-stno")) || "";
    const tryId = (root && root.getAttribute("data-try")) || "";
    const answers = readManualAnswers(root);
    if (!answers.some(Boolean)) {
      status(t("請先輸入至少一題答案。", "Enter at least one answer."), true);
      return false;
    }
    scoresOpenStno = stno;
    status(t("正在儲存手動答案…", "Saving entered answers…"));
    if (tryId) return applyTeacherMcAnswers(asg, tryId, answers, { manual: true });
    return createTeacherManualMc(asg, stno, answers);
  }

  function bindManualMcEditors(box, asg, rerender) {
    if (!box) return;
    box.querySelectorAll(".mc-manual").forEach((root) => {
      const paste = root.querySelector(".mc-manual-paste");
      const qs = root.querySelector(".mc-manual-qs");
      if (qs) {
        qs.onclick = (e) => {
          const b = e.target.closest(".web-bub");
          if (!b || !qs.contains(b)) return;
          e.preventDefault();
          e.stopPropagation();
          const i = Number(b.getAttribute("data-qi"));
          const opt = b.getAttribute("data-opt") || "";
          const cur = readManualAnswers(root);
          if (!(i >= 0) || !opt) return;
          cur[i] = cur[i] === opt ? "" : opt;
          paintManualMc(root, cur);
          if (paste) paste.value = manualAnswersText(cur);
        };
      }
      if (paste) {
        paste.oninput = () => {
          const n = root.querySelectorAll(".mc-man-q").length;
          paintManualMc(root, parseKey(paste.value, n));
        };
      }
      const save = root.querySelector("[data-save-manual]");
      if (!save) return;
      save.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (save.disabled) return;
        save.disabled = true;
        const dirty = snapshotDirtyWritten(box);
        const ok = await saveManualMcFromEditor(actionAsg(root, asg), root);
        if (!ok) {
          save.disabled = false;
          return;
        }
        status(t("已儲存手動答案，並同步計分。", "Entered answers saved and counted."));
        if (rerender) await rerender();
        restoreDirtyWritten($("t-scorebox"), dirty);
      };
    });
  }

  async function rereadMcTry(asg, stno, tryId) {
    if (!asg || !stno || !tryId) return;
    const groups = groupMcTries(asg, stno);
    const tr = groups.find((g) => g.id === tryId || tryMemberIds(g).indexOf(tryId) >= 0);
    const files = assignFilesToTryGroups(asg.id, stno, groups).get((tr && tr.id) || tryId) || [];
    if (!files.length) {
      status(t("這次沒有可辨識的原件。", "This try has no original to re-read."), true);
      return;
    }
    status(t("正在重新辨識原件…", "Re-reading the original…"));
    const read = await readAnswersFromRecs(asg, files);
    if (!read || !read.ok || !Array.isArray(read.answers)) {
      status(t("仍未能讀到答題紙。請改用「按原檔重選答案」，或請學生四角入鏡重拍。", "Still could not read the sheet. Reselect from the original, or ask the student to rephotograph with all four corners in view."), true);
      return;
    }
    const ok = await applyTeacherMcAnswers(asg, (tr && tr.id) || tryId, read.answers, { teacherCorrected: false });
    if (ok) {
      const g = gradeAnswers(normalizeMcAnswers(read.answers, asg.n), asg.key, mcMarkList(asg));
      status(t("已按原件重新辨識並入分：", "Re-read from the original and scored: ") + fmtMark(g.score) + "/" + fmtMark(g.max));
    }
  }

  function closeTeacherReselect() {
    const box = $("mc-reselect");
    if (!box) return;
    box.querySelectorAll("img[data-reselect-url]").forEach((img) => {
      try { URL.revokeObjectURL(img.getAttribute("data-reselect-url")); } catch {}
    });
    box.hidden = true;
    box.innerHTML = "";
  }

  async function openTeacherReselect(asg, stno, tryId) {
    if (!asg || !stno || !tryId) return;
    const groups = groupMcTries(asg, stno);
    const tr = groups.find((g) => g.id === tryId || tryMemberIds(g).indexOf(tryId) >= 0)
      || (state.mcSubmissions || []).find((s) => s && s.id === tryId);
    if (!tr) {
      status(t("找不到這次交卷。", "Could not find this try."), true);
      return;
    }
    const files = assignFilesToTryGroups(asg.id, stno, groups).get(tr.id)
      || studentScriptRecs(asg.id, stno).filter((r) => fileKindOf(r) !== "written");
    if (!files.length) {
      status(t("這次沒有原件可對。", "This try has no original to check."), true);
      return;
    }
    let box = $("mc-reselect");
    if (!box) {
      box = el("div", "mc-reselect");
      box.id = "mc-reselect";
      document.body.appendChild(box);
    }
    const answers = normalizeMcAnswers(tr.answers, asg.n);
    const name = lookupName(stno) || tr.name || "";
    box.hidden = false;
    box.innerHTML =
      '<div class="mc-reselect-card">' +
        "<h3>" + t("按原檔重選答案", "Reselect answers from the original") + "</h3>" +
        '<p class="hint">' + escapeHtml(stno + (name ? " · " + name : "") + " · " + (asg.title || "")) + "</p>" +
        '<p class="hint">' + t("對着學生上載的原檔重選。儲存後會用這次計分，並在學生頁顯示拍攝不合規格的提示。", "Reselect while looking at the uploaded original. Saving counts this try and shows the student a photo-spec notice.") + "</p>" +
        '<div class="mc-reselect-grid">' +
          '<div class="mc-reselect-preview" id="mc-reselect-preview"><p class="hint">' + t("正在載入原件…", "Loading the original…") + "</p></div>" +
          '<div class="mc-reselect-qs" id="mc-reselect-qs"></div>' +
        "</div>" +
        '<div class="actions">' +
          '<button type="button" class="btn primary" id="mc-reselect-save">' + t("儲存並通知學生", "Save and notify student") + "</button>" +
          '<button type="button" class="btn" id="mc-reselect-cancel">' + t("取消", "Cancel") + "</button>" +
        "</div>" +
      "</div>";
    const qs = $("mc-reselect-qs");
    const paintQs = () => {
      qs.innerHTML = answers.map((a, i) =>
        '<div class="web-q"><span class="qn">' + (i + 1) + "</span><div class=\"web-bubs\">" +
        OPTS.map((opt) =>
          '<button type="button" class="web-bub' + (a === opt ? " on" : "") + '" data-qi="' + i + '" data-opt="' + opt + '">' + opt + "</button>"
        ).join("") +
        "</div></div>"
      ).join("");
    };
    paintQs();
    qs.onclick = (e) => {
      const b = e.target.closest(".web-bub");
      if (!b || !qs.contains(b)) return;
      const i = Number(b.getAttribute("data-qi"));
      const opt = b.getAttribute("data-opt");
      if (!(i >= 0) || !opt) return;
      answers[i] = answers[i] === opt ? "" : opt;
      paintQs();
    };
    $("mc-reselect-cancel").onclick = () => closeTeacherReselect();
    box.onclick = (e) => { if (e.target === box) closeTeacherReselect(); };
    $("mc-reselect-save").onclick = async () => {
      const btn = $("mc-reselect-save");
      if (btn) btn.disabled = true;
      status(t("正在保存重選答案…", "Saving reselected answers…"));
      const ok = await applyTeacherMcAnswers(asg, tr.id, answers, { teacherCorrected: true, notifyStudent: true });
      closeTeacherReselect();
      if (ok) {
        status(t("已按原檔重選並通知學生。", "Reselected from the original and notified the student."));
        if (typeof fillScores === "function") { /* fillScores is local to renderScores */ }
        renderApp();
      } else if (btn) btn.disabled = false;
    };
    const preview = $("mc-reselect-preview");
    const bits = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const file = await recToSheetFile(files[i]);
        if (!file) continue;
        const canvases = await fileToCanvases(file);
        canvases.forEach((c, p) => {
          const url = c.toDataURL("image/jpeg", 0.72);
          bits.push('<img class="mc-reselect-img" alt="" src="' + url + '"><p class="hint">' +
            escapeHtml((files[i].fileName || "") + (canvases.length > 1 ? " p." + (p + 1) : "")) + "</p>");
        });
      } catch {}
    }
    preview.innerHTML = bits.join("") || '<p class="hint">' + t("未能載入原件。", "Could not load the original.") + "</p>";
  }

  async function toggleAssignmentFlag(asg, field) {
    if (!asg || rejectForeignAssignment(asg) || (field !== "answersPublished" && field !== "scriptsReturned")) return;
    asg[field] = !asg[field];
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    status(t("正在同步…", "Saving…"));
    const remote = await pushRemote("upsertAssignment", { assignment: asg });
    applySyncResult(remote, asg);
    if (cloudSynced(remote)) {
      if (field === "answersPublished") {
        status(asg.answersPublished
          ? t("已發佈 MC 答案。已交卷的學生重新整理後會看到對錯。", "MC answers published. Students who submitted will see right and wrong after refresh.")
          : t("已收回 MC 答案。", "MC answers hidden from students."));
      } else {
        status(asg.scriptsReturned
          ? t("已發還已改卷。學生會看到全班答案卷（如有）及自己已批改卷的全部頁。", "Marked scripts returned. Students will see the class answer script (if any) and every page of their marked script.")
          : t("已收回已改卷。", "Marked scripts hidden from students."));
      }
    }
    renderApp();
  }

  async function setStudentCorrected(asg, stno, done) {
    if (!asg || !stno || rejectForeignAssignment(asg)) return false;
    const want = String(stno);
    if (isLocalUiPreview()) {
      asg.correctedStnos = nextCorrectedStnos(asg, want, done);
      asg.updatedAt = new Date().toISOString();
      saveState(state);
      return true;
    }
    const remote = await pushRemote("setStudentCorrected", { assignmentId: asg.id, stno: want, done: !!done });
    if (remote && remote.ok && remote.state) {
      state = mergeState(state, remote);
      saveState(state);
    }
    return cloudSynced(remote);
  }

  async function returnStudentScripts(asg, stno) {
    if (!asg || !stno || rejectForeignAssignment(asg)) return;
    if (asgReturnedToStudent(asg, stno)) {
      status(t("已發還給此生。", "Already returned to this student."));
      return;
    }
    const hasOfficial = officialAnswerRecs(asg.id).length > 0;
    const hasMark = assignmentFileRecords(asg.id, stno).some((r) => isTeacherReturnSource(r.source));
    if (!hasOfficial && !hasMark) {
      status(t("尚未有可發還的批改 PDF 或全班答案卷。", "There is nothing to return yet — no marked PDF or class answer script."), true);
      return;
    }
    if (!confirm(t(
      "確定派發答案給 " + stno + "？該生會看到全班答案卷（如有）及自己已批改卷的全部頁。",
      "Send answers to " + stno + "? They will see the class answer script (if any) and every page of their marked script."
    ))) return;
    const list = asgReturnedStnos(asg);
    if (!list.includes(stno)) list.push(stno);
    asg.returnedStnos = list;
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    if (isLocalUiPreview()) {
      status(t("已派發答案給 " + stno + "。", "Answers sent to " + stno + "."));
      renderApp();
      return;
    }
    status(t("正在派發答案給 " + stno + "…", "Sending answers to " + stno + "…"));
    const remote = await pushRemote("returnStudentScripts", { assignmentId: asg.id, stno });
    applySyncResult(remote, asg);
    if (remote && remote.ok && remote.state) {
      state = mergeState(state, remote);
      saveState(state);
    }
    if (cloudSynced(remote)) {
      status(t(
        "已派發答案給 " + stno + "。該生重新整理後可看全班答案卷（如有）及自己已批改卷的全部頁。",
        "Answers sent to " + stno + ". After refresh they will see the class answer script (if any) and every page of their marked script."
      ));
    }
    renderApp();
  }

  async function recallStudentScripts(asg, stno) {
    if (!asg || !stno || rejectForeignAssignment(asg)) return;
    if (asgScriptsReturned(asg)) {
      status(t("全班已發還。請用上方「收回已改卷」。", "Class already returned. Use Recall marked scripts above."), true);
      return;
    }
    if (!asgReturnedStnoListed(asg, stno)) {
      status(t("尚未單獨發還給此生。", "This student has not been returned individually."));
      return;
    }
    if (!confirm(t(
      "確定收回已派發給 " + stno + " 的答案？該生將看不到全班答案卷及批改 PDF。檔案仍保留，可再派發。",
      "Recall answers sent to " + stno + "? They will no longer see the class answer script or marked PDF. Files are kept so you can send them again."
    ))) return;
    asg.returnedStnos = asgReturnedStnos(asg).filter((s) => String(s) !== String(stno));
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    if (isLocalUiPreview()) {
      status(t("已收回答案給 " + stno + "。", "Answers recalled for " + stno + "."));
      renderApp();
      return;
    }
    status(t("正在收回答案給 " + stno + "…", "Recalling answers for " + stno + "…"));
    const remote = await pushRemote("recallStudentScripts", { assignmentId: asg.id, stno });
    applySyncResult(remote, asg);
    if (remote && remote.ok && remote.state) {
      state = mergeState(state, remote);
      saveState(state);
    }
    if (cloudSynced(remote)) {
      status(t(
        "已收回已改卷給 " + stno + "。該生重新整理後看不到全班答案卷及批改 PDF。",
        "Recalled marked scripts for " + stno + ". After refresh they will no longer see the class answer script or marked PDF."
      ));
    }
    renderApp();
  }

  async function deleteAssignmentWithConfirm(asg) {
    if (!asg) return;
    if (!canDeleteAssignment(asg)) {
      status(t("只有建立這份作業的老師可以刪除。", "Only the teacher who created this assignment can delete it."), true);
      return;
    }
    const title = asg.title || t("未命名", "Untitled");
    if (!confirm(t(
      "警告：即將刪除「" + title + "」。學生將不能再開這份交卷頁。此操作不能復原。",
      "Warning: this will delete “" + title + "”. Students will no longer see this assignment. This cannot be undone."
    ))) return;
    if (!confirm(t(
      "再確認一次：真的刪除這份功課／測驗？按取消可保留。",
      "Confirm again: delete this assignment / test? Cancel to keep it."
    ))) return;
    dropAssignmentLocals(state, asg.id);
    saveState(state);
    const remote = await pushRemote("deleteAssignment", { id: asg.id });
    if (remote && remote.error === "forbidden") {
      status(t("伺服器拒絕刪除：只有建立者可以刪。", "Delete rejected: only the creator can delete this."), true);
      return;
    }
    applySyncResult(remote);
    if (remote && remote.ok && remote.state) {
      state = mergeState(state, remote);
      saveState(state);
    }
    renderApp();
  }

  async function toggleAssignmentPaper(asg) {
    if (!asg || rejectForeignAssignment(asg)) return;
    asg.paperOnly = !asgPaperOnly(asg);
    asg.updatedAt = new Date().toISOString();
    lastAssignmentId = asg.id;
    saveState(state);
    status(t("正在同步收取方式…", "Saving collection mode…"));
    const remote = await pushRemote("upsertAssignment", { assignment: asg });
    applySyncResult(remote, asg);
    if (cloudSynced(remote)) {
      status(asgPaperOnly(asg)
        ? t("已改為只收紙本並同步。學生不能網上交。", "Set to paper-only and synced. Students cannot submit online.")
        : t("已准網上交並同步。", "Online submit enabled and synced."));
    }
    renderApp();
  }

  function blankAssignmentDraft(seed) {
    const forms = teacherAllowedForms();
    const form = normalizeForm(seed && seed.form)
      || teacherAsgForm
      || ((forms[0] && forms[0].id) || "4");
    const allowedSub = teacherAllowedSubjects(form);
    const subject = (seed && seed.subject && allowedSub.some((s) => s.id === normalizeSubjectId(seed.subject)))
      ? normalizeSubjectId(seed.subject)
      : ((teacherAsgSubject && allowedSub.some((s) => s.id === teacherAsgSubject))
        ? teacherAsgSubject
        : ((allowedSub[0] && allowedSub[0].id) || "ECON-CHI"));
    return {
      id: uid(),
      title: "",
      form,
      subject,
      n: 10,
      key: Array(10).fill(""),
      open: true,
      paperOnly: false,
      hasMc: true,
      hasWritten: false,
      submissionOnly: false,
      workType: "",
      workNo: null,
      writtenMax: 100,
      writtenN: 1,
      writtenEach: 0,
      writtenSource: "",
      mcSource: "",
      mcMarkEach: 1,
      mcMarks: [],
      answersPublished: false,
      scriptsReturned: false,
      returnedStnos: [],
      deadline: "",
      createdBy: teacherAccount() || TEACHER_USER,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      _draft: true
    };
  }

  async function createNewAssignment(seed) {
    teacherDraftAsg = null;
    const n = blankAssignmentDraft(seed);
    delete n._draft;
    n.title = t("新作業", "New assignment");
    state.assignments.unshift(n);
    lastAssignmentId = n.id;
    if (n.form && n.form !== teacherAsgForm) {
      teacherAsgForm = n.form;
      persistTeacherAsgFilters();
    }
    saveState(state);
    status(t("正在同步作業…", "Saving assignment…"));
    const remote = await pushRemote("upsertAssignment", { assignment: n });
    applySyncResult(remote, n);
    renderApp();
    return n;
  }

  async function saveAsgFromForm(asg) {
    if (rejectForeignAssignment(asg)) return;
    asg.title = $("a-title").value.trim() || t("未命名", "Untitled");
    asg.form = normalizeForm($("a-form") && $("a-form").value);
    if (!asg.form) {
      status(t("請選擇年級。只有該年級學生看得到交卷頁。", "Choose a form. Only that form can open the submission page."), true);
      return;
    }
    asg.subject = $("a-subj").value;
    if (!subjectAllowedForForm(asg.subject, asg.form)) {
      status(t("此年級不能選此科目。中三只可商業基礎；中四至中六沒有商業基礎。", "This form cannot use that subject. Form 3 is Business Fundamentals only; Forms 4–6 do not have it."), true);
      return;
    }
    asg.workType = normalizeWorkType($("a-wtype") && $("a-wtype").value);
    const rawNo = $("a-wno") ? String($("a-wno").value).trim() : "";
    asg.workNo = rawNo === "" ? null : asgWorkNo({ workNo: rawNo });
    if ($("a-n")) asg.n = Math.max(1, Math.min(60, Number($("a-n").value) || 10));
    if ($("a-key")) asg.key = parseKey($("a-key").value, asg.n);
    if ($("a-paper-chk")) asg.paperOnly = !!$("a-paper-chk").checked;
    const schemeRows = readWrittenSchemeRows();
    const writtenFilled = schemeRows.some((r) => r.marks > 0 || r.sub)
      || !!($("a-wsrc") && $("a-wsrc").value.trim());
    asg.hasMc = !!($("a-mc") && $("a-mc").checked);
    asg.hasWritten = !!($("a-written") && $("a-written").checked) || writtenFilled;
    asg.submissionOnly = !!($("a-submit-only") && $("a-submit-only").checked);
    if (!asg.hasMc && !asg.hasWritten) {
      status(t("請至少勾選選擇題或長題。", "Turn on multiple choice or written work."), true);
      return;
    }
    asg.mcSource = ($("a-mc-src") && $("a-mc-src").value.trim()) || "";
    asg.mcMarkEach = Math.max(0, Number($("a-mk-each") && $("a-mk-each").value) || 1);
    asg.mcMarks = readMarkGrid(asg.n, asg.mcMarkEach);
    const partCount = clampWrittenCount($("a-wn") && $("a-wn").value, schemeRows.length || 1);
    const parts = schemeRows.slice(0, partCount);
    while (parts.length < partCount) parts.push({ q: String(parts.length + 1), sub: "", marks: 0 });
    const partSum = parts.reduce((p, r) => p + (Number(r.marks) || 0), 0);
    const hasScheme = parts.some((r) => r.sub || r.marks > 0);
    asg.writtenN = partCount;
    asg.writtenSource = ($("a-wsrc") && $("a-wsrc").value.trim()) || "";
    if (hasScheme) {
      asg.writtenParts = parts.map((r) => ({
        q: cleanQuestionNo(r.q, 1),
        sub: cleanPartLabel(r.sub),
        marks: Math.max(0, Math.min(100, Number(r.marks) || 0))
      }));
      asg.writtenEach = 0;
      asg.writtenMarks = [];
      asg.writtenMax = Math.max(1, Math.min(100, partSum || Number($("a-wmax") && $("a-wmax").value) || 1));
    } else {
      asg.writtenParts = [];
      asg.writtenEach = 0;
      asg.writtenMarks = [];
      asg.writtenMax = Math.max(1, Math.min(100, Number($("a-wmax") && $("a-wmax").value) || writtenMaxOf(asg)));
    }
    asg.deadline = deadlineFromLocalInput($("a-deadline") && $("a-deadline").value);
    if (!asg.createdBy) asg.createdBy = teacherAccount() || TEACHER_USER;
    asg.updatedAt = new Date().toISOString();
    if (asg._draft) {
      delete asg._draft;
      if (!(state.assignments || []).some((a) => a && a.id === asg.id)) state.assignments.unshift(asg);
      teacherDraftAsg = null;
    }
    saveState(state);
    status(t("正在同步作業…", "Saving assignment…"));
    const remote = await pushRemote("upsertAssignment", { assignment: asg });
    const synced = applySyncResult(remote, asg);
    teacherDraftAsg = blankAssignmentDraft(asg);
    lastAssignmentId = "";
    renderApp();
    if (synced) {
      const published = t("已發佈給學生。", "Published to students.");
      status(published);
      appPopup(published);
    }
  }

  function rosterRowFromPublic(a) {
    return {
      stno: a.stno,
      name: a.name || "",
      realName: a.realName || "",
      subjects: normalizeSubjects(a.subjects),
      createdAt: a.createdAt || ""
    };
  }

  function currentRoster() {
    const rows = cloudOk ? roster.slice() : loadLocalAccounts();
    return rows.map(rosterRowFromPublic);
  }

  function readStudentRosterFilters() {
    if (studentRosterFiltersReady) return;
    studentRosterFiltersReady = true;
    try {
      const raw = JSON.parse(sessionStorage.getItem(STU_FILTER_KEY) || "null");
      if (raw && typeof raw === "object") {
        studentRosterForm = normalizeForm(raw.form) || "";
        studentRosterSubject = normalizeSubjectId(raw.subject) || "";
      }
    } catch {}
  }

  function persistStudentRosterFilters() {
    try {
      sessionStorage.setItem(STU_FILTER_KEY, JSON.stringify({
        form: studentRosterForm,
        subject: studentRosterSubject
      }));
    } catch {}
  }

  function filteredRoster() {
    readStudentRosterFilters();
    return currentRoster().filter((a) => {
      if (studentRosterForm && formOfStno(a.stno) !== studentRosterForm) return false;
      if (studentRosterSubject) {
        const mine = normalizeSubjects(a.subjects);
        if (mine.indexOf(studentRosterSubject) < 0) return false;
      }
      return true;
    }).sort((a, b) => String(a.stno).localeCompare(String(b.stno)));
  }

  function studentRosterFilterHtml() {
    readStudentRosterFilters();
    const forms = teacherAllowedForms();
    if (studentRosterForm && !forms.some((f) => f.id === studentRosterForm)) studentRosterForm = "";
    const subjList = studentRosterForm
      ? teacherAllowedSubjects(studentRosterForm)
      : (() => {
          const seen = {};
          const out = [];
          forms.forEach((f) => {
            teacherAllowedSubjects(f.id).forEach((s) => {
              if (seen[s.id]) return;
              seen[s.id] = true;
              out.push(s);
            });
          });
          return out.length ? out : SUBJECTS.slice();
        })();
    if (studentRosterSubject && !subjList.some((s) => s.id === studentRosterSubject)) studentRosterSubject = "";
    const subjOpts = subjList.map((s) =>
      '<option value="' + s.id + '"' + (studentRosterSubject === s.id ? " selected" : "") + ">" + t(s.zh, s.en) + "</option>"
    ).join("");
    return '<div class="asg-pick asg-pick-solo stu-filters">' +
      '<label>' + t("年級", "Form") + '<select id="t-stu-grade">' +
        '<option value=""' + (studentRosterForm ? "" : " selected") + ">" + t("全部", "All") + "</option>" +
        forms.map((f) => '<option value="' + f.id + '"' + (studentRosterForm === f.id ? " selected" : "") + ">" + t(f.zh, f.en) + "</option>").join("") +
      "</select></label>" +
      '<label>' + t("科目", "Subject") + '<select id="t-stu-subj-filter">' +
        '<option value=""' + (studentRosterSubject ? "" : " selected") + ">" + t("全部", "All") + "</option>" +
        subjOpts +
      "</select></label>" +
    "</div>";
  }

  function parseFormCell(raw) {
    const direct = normalizeForm(raw);
    if (direct) return direct;
    const s = String(raw || "").trim();
    const zh = { "中三": "3", "中四": "4", "中五": "5", "中六": "6" };
    if (zh[s]) return zh[s];
    const m = /(?:form|f|s)\s*([3-6])/i.exec(s);
    return m ? m[1] : "";
  }

  function parseSubjectCell(raw) {
    const id = normalizeSubjectId(raw);
    if (id && SUBJECTS.some((s) => s.id === id)) return id;
    const compact = String(raw || "").replace(/\s+/g, "").toLowerCase();
    if (!compact) return "";
    const hit = SUBJECTS.find((s) => {
      const zh = s.zh.replace(/\s+/g, "").toLowerCase();
      const en = s.en.replace(/\s+/g, "").toLowerCase();
      return compact === zh || compact === en;
    });
    return hit ? hit.id : "";
  }

  function classListColKey(h) {
    const s = String(h || "").trim().toLowerCase()
      .replace(/[()（）]/g, "")
      .replace(/[_\s./]+/g, "");
    if (!s) return "";
    if (s.indexOf("form") >= 0 || s.indexOf("年級") >= 0 || s === "grade" || s === "級") return "form";
    if (s.indexOf("subject") >= 0 || s.indexOf("科目") >= 0) return "subject";
    if (s.indexOf("note") >= 0 || s.indexOf("備註") >= 0 || s === "例子" || s === "example") return "note";
    if (s.indexOf("real") >= 0 || s.indexOf("真實") >= 0 || s.indexOf("中文姓名") >= 0 || s === "中文名" || s.indexOf("chinesename") >= 0) return "realName";
    if (s.indexOf("nick") >= 0 || s.indexOf("暱稱") >= 0 || s.indexOf("英文姓名") >= 0 || s.indexOf("englishname") >= 0) return "name";
    if (s.indexOf("classno") >= 0 || s.indexOf("學號") >= 0 || s === "stno" || s === "classnumber" || s === "studentno") return "stno";
    if (s === "no" || s === "number" || s === "座號" || s === "num") return "seat";
    if (s === "name" || s === "姓名" || s === "學生姓名" || s === "studentname") return "nameOrReal";
    if (s.indexOf("班別") >= 0 || s === "class" || s === "班") return "classGroup";
    return "";
  }

  function classListLabelKey(cell) {
    const s = String(cell || "").trim();
    if (!s || s.length > 24) return "";
    return classListColKey(s);
  }

  function parseClassLetter(raw) {
    const s = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    const both = /^([3-6])([A-I])$/.exec(s);
    if (both) return { letter: both[2], form: both[1] };
    const one = /^([A-I])$/.exec(s);
    if (one) return { letter: one[1], form: "" };
    return { letter: "", form: "" };
  }

  function classListStnoFromParts(raw, form, letter) {
    const full = normalizeStno(raw);
    if (full) return full;
    const s = String(raw == null ? "" : raw).trim().replace(/\.0$/, "");
    if (!/^\d{1,2}$/.test(s) || !form || !letter) return "";
    return form + String(letter.charCodeAt(0) - 64) + s.padStart(2, "0");
  }

  function isClassListExample(rec) {
    const note = String(rec.note || "").trim().toLowerCase();
    if (note === "例子" || note === "example") return true;
    const blob = [rec.realName, rec.name, rec.stno].join(" ");
    return blob.indexOf("（例子）") >= 0 || blob.toLowerCase().indexOf("(example)") >= 0;
  }

  function rowsFromClassListTable(table) {
    const lines = (table || []).filter((row) => Array.isArray(row) && row.some((c) => String(c == null ? "" : c).trim()));
    const skipped = [];
    let examples = 0;
    if (!lines.length) return { rows: [], skipped, examples };
    let headerAt = -1;
    let keys = [];
    for (let i = 0; i < Math.min(lines.length, 20); i++) {
      const mapped = lines[i].map(classListColKey);
      const hasStno = mapped.indexOf("stno") >= 0 || (mapped.indexOf("classGroup") >= 0 && mapped.indexOf("seat") >= 0);
      const hasWho = mapped.indexOf("realName") >= 0 || mapped.indexOf("name") >= 0 || mapped.indexOf("nameOrReal") >= 0 || mapped.indexOf("subject") >= 0;
      if (hasStno && hasWho) {
        headerAt = i;
        keys = mapped;
        break;
      }
    }
    if (headerAt < 0) keys = ["stno", "realName", "name"];
    let sheetForm = "";
    let sheetSubject = "";
    let sheetLetter = "";
    const setupEnd = headerAt < 0 ? 0 : headerAt;
    for (let i = 0; i < setupEnd; i++) {
      const key = classListLabelKey(lines[i][0]);
      const value = lines[i][1];
      if (key === "form") sheetForm = parseFormCell(value) || sheetForm;
      else if (key === "subject") sheetSubject = parseSubjectCell(value) || sheetSubject;
      else if (key === "classGroup") {
        const parsed = parseClassLetter(value);
        if (parsed.letter) sheetLetter = parsed.letter;
        if (parsed.form) sheetForm = parsed.form;
      }
    }
    const start = headerAt < 0 ? 0 : headerAt + 1;
    const byKey = new Map();
    for (let i = start; i < lines.length; i++) {
      const line = lines[i];
      const rec = { form: "", subject: "", stno: "", realName: "", name: "", note: "", seat: "", classGroup: "" };
      keys.forEach((key, col) => {
        if (!key) return;
        const val = line[col] == null ? "" : line[col];
        if (key === "nameOrReal") {
          if (!rec.realName) rec.realName = val;
          else if (!rec.name) rec.name = val;
          return;
        }
        if (rec[key]) return;
        rec[key] = val;
      });
      const blank = !String(rec.form).trim() && !String(rec.subject).trim() && !String(rec.stno).trim() && !String(rec.realName).trim() && !String(rec.name).trim() && !String(rec.seat).trim() && !String(rec.classGroup).trim();
      if (blank) continue;
      if (isClassListExample(rec)) {
        examples++;
        continue;
      }
      const rowForm = parseFormCell(rec.form) || sheetForm;
      const rowSubject = parseSubjectCell(rec.subject) || sheetSubject;
      const rowLetter = parseClassLetter(rec.classGroup);
      const letter = rowLetter.letter || sheetLetter;
      const formHint = rowLetter.form || rowForm;
      const fromParts = classListStnoFromParts(rec.seat, formHint, letter);
      const stno = normalizeStno(rec.stno) || fromParts || classListStnoFromParts(rec.stno, formHint, letter);
      const form = stno ? formOfStno(stno) : formHint;
      const subject = rowSubject;
      const why = !stno
        ? t("學號無效。請填 5101 或 5A01。", "Invalid class no. Use 5101 or 5A01.")
        : !form
          ? t("請在上面選擇年級。", "Choose the form above.")
          : (rowForm && formOfStno(stno) !== rowForm)
            ? t("學號與年級不符", "class no. does not match form")
            : !subject
              ? t("請在上面選擇科目。", "Choose the subject above.")
              : !subjectAllowedForForm(subject, form)
                ? t("這級沒有這個科目", "subject is not taught in this form")
                : "";
      if (why) {
        if (skipped.length < 12) skipped.push(t("第 ", "Row ") + (i + 1) + t(" 列：", ": ") + why);
        continue;
      }
      byKey.set(form + "|" + subject + "|" + stno, {
        form,
        subject,
        stno,
        realName: String(rec.realName || "").trim().slice(0, 80),
        name: String(rec.name || "").trim().slice(0, 80)
      });
    }
    return { rows: [...byKey.values()], skipped, examples };
  }

  function filteredClassList() {
    readStudentRosterFilters();
    return officialRows().filter((row) => {
      if (!classListVisible(row)) return false;
      if (studentRosterForm && row.form !== studentRosterForm) return false;
      if (studentRosterSubject && row.subject !== studentRosterSubject) return false;
      return true;
    }).sort((a, b) => (a.form + a.subject + a.stno).localeCompare(b.form + b.subject + b.stno));
  }

  function classListGroupSummary(rows) {
    const counts = new Map();
    (rows || []).forEach((row) => {
      const key = formLabel(row.form) + " · " + subjectLabel(row.subject);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()].map(([key, n]) => key + " " + n + t(" 人", "")).join("；");
  }

  async function tableToWorkbook(aoa, sheetName, filename, textCols) {
    const xlsx = await loadSheetJs();
    if (xlsx) {
      const ws = xlsx.utils.aoa_to_sheet(aoa);
      (textCols || []).forEach((col) => {
        for (let r = 1; r < aoa.length; r++) {
          const addr = xlsx.utils.encode_cell({ r, c: col });
          if (!ws[addr]) continue;
          ws[addr].t = "s";
          ws[addr].v = String(ws[addr].v == null ? "" : ws[addr].v);
        }
      });
      const wb = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(wb, ws, sheetName);
      xlsx.writeFile(wb, filename);
      return;
    }
    const lines = aoa.map((row) => row.map(csvCell).join(","));
    downloadBlob(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }), filename.replace(/\.xlsx$/, ".csv"));
  }

  function classListChoiceLabels() {
    const forms = FORMS.map((f) => t(f.zh, f.en));
    const senior = SUBJECTS.filter((s) => s.id !== "BF").map((s) => t(s.zh, s.en));
    const bf = t(SUBJECTS.find((s) => s.id === "BF").zh, SUBJECTS.find((s) => s.id === "BF").en);
    return { forms, senior, bf };
  }

  function worksheetDataValidationsXml(specs) {
    const items = specs.map((spec) => {
      const formula = String(spec.formula1 || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const sqref = String(spec.sqref || "").replace(/&/g, "&amp;").replace(/"/g, "");
      return '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="' + sqref + '"><formula1>' + formula + "</formula1></dataValidation>";
    }).join("");
    return '<dataValidations count="' + specs.length + '">' + items + "</dataValidations>";
  }

  function zipU16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  function zipU32(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
  }

  function zipPutU32(bytes, offset, value) {
    const n = value >>> 0;
    bytes[offset] = n & 255;
    bytes[offset + 1] = (n >>> 8) & 255;
    bytes[offset + 2] = (n >>> 16) & 255;
    bytes[offset + 3] = (n >>> 24) & 255;
  }

  function zipCrc32(data) {
    let c = ~0;
    for (let i = 0; i < data.length; i++) {
      c ^= data[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  }

  function zipFindEocd(bytes) {
    const start = Math.max(0, bytes.length - 22 - 65535);
    for (let i = bytes.length - 22; i >= start; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i;
    }
    return -1;
  }

  function zipPackage(bytes) {
    const eocd = zipFindEocd(bytes);
    if (eocd < 0) return null;
    const count = zipU16(bytes, eocd + 10);
    let p = zipU32(bytes, eocd + 16);
    const entries = [];
    for (let n = 0; n < count; n++) {
      if (p + 46 > bytes.length || zipU32(bytes, p) !== 0x02014b50) return null;
      const method = zipU16(bytes, p + 10);
      const compSize = zipU32(bytes, p + 20);
      const nameLen = zipU16(bytes, p + 28);
      const extraLen = zipU16(bytes, p + 30);
      const commentLen = zipU16(bytes, p + 32);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
      entries.push({
        method,
        compSize,
        localOff: zipU32(bytes, p + 42),
        name,
        cdPos: p,
        cdLen: 46 + nameLen + extraLen + commentLen
      });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return { eocd, entries };
  }

  function storedZipEntry(bytes, name) {
    const parsed = zipPackage(bytes);
    if (!parsed) return null;
    const entry = parsed.entries.find((item) => item.name === name);
    if (!entry || entry.method !== 0) return null;
    if ((zipU16(bytes, entry.localOff + 6) & 8) !== 0) return null;
    const start = entry.localOff + 30 + zipU16(bytes, entry.localOff + 26) + zipU16(bytes, entry.localOff + 28);
    return bytes.subarray(start, start + entry.compSize);
  }

  function insertZipBytes(data, marker, block, after) {
    const needle = new TextEncoder().encode(marker);
    outer: for (let i = 0; i <= data.length - needle.length; i++) {
      for (let j = 0; j < needle.length; j++) if (data[i + j] !== needle[j]) continue outer;
      const at = after ? i + needle.length : i;
      const out = new Uint8Array(data.length + block.length);
      out.set(data.subarray(0, at), 0);
      out.set(block, at);
      out.set(data.subarray(at), at + block.length);
      return out;
    }
    return null;
  }

  function patchStoredZipEntry(bytes, name, newData) {
    const parsed = zipPackage(bytes);
    if (!parsed) return null;
    const target = parsed.entries.find((entry) => entry.name === name);
    if (!target || target.method !== 0) return null;
    if (zipU32(bytes, target.localOff) !== 0x04034b50) return null;
    const crc = zipCrc32(newData);
    const ordered = parsed.entries.slice().sort((a, b) => a.localOff - b.localOff);
    const chunks = [];
    const newOff = new Map();
    let cursor = 0;
    ordered.forEach((entry) => {
      const headLen = 30 + zipU16(bytes, entry.localOff + 26) + zipU16(bytes, entry.localOff + 28);
      const head = bytes.subarray(entry.localOff, entry.localOff + headLen);
      const data = bytes.subarray(entry.localOff + headLen, entry.localOff + headLen + entry.compSize);
      newOff.set(entry.localOff, cursor);
      if (entry.name === name) {
        const patched = new Uint8Array(head);
        zipPutU32(patched, 14, crc);
        zipPutU32(patched, 18, newData.length);
        zipPutU32(patched, 22, newData.length);
        chunks.push(patched, newData);
        cursor += patched.length + newData.length;
      } else {
        chunks.push(head, data);
        cursor += head.length + data.length;
      }
    });
    const cdStart = cursor;
    parsed.entries.forEach((entry) => {
      const cd = new Uint8Array(bytes.subarray(entry.cdPos, entry.cdPos + entry.cdLen));
      zipPutU32(cd, 42, newOff.get(entry.localOff));
      if (entry.name === name) {
        zipPutU32(cd, 16, crc);
        zipPutU32(cd, 20, newData.length);
        zipPutU32(cd, 24, newData.length);
      }
      chunks.push(cd);
      cursor += cd.length;
    });
    const commentLen = zipU16(bytes, parsed.eocd + 20);
    const eocd = new Uint8Array(bytes.subarray(parsed.eocd, parsed.eocd + 22 + commentLen));
    zipPutU32(eocd, 12, cursor - cdStart);
    zipPutU32(eocd, 16, cdStart);
    chunks.push(eocd);
    const out = new Uint8Array(cursor + eocd.length);
    let written = 0;
    chunks.forEach((chunk) => {
      out.set(chunk, written);
      written += chunk.length;
    });
    return out;
  }

  async function workbookToBlob(xlsx, wb, validations) {
    const raw = xlsx.write(wb, { type: "array", bookType: "xlsx" });
    let bytes = raw instanceof Uint8Array ? raw.slice() : new Uint8Array(raw);
    if (validations && validations.length) {
      const sheet = storedZipEntry(bytes, "xl/worksheets/sheet1.xml");
      const block = new TextEncoder().encode(worksheetDataValidationsXml(validations));
      let next = sheet ? insertZipBytes(sheet, "<ignoredErrors", block, false) : null;
      if (!next && sheet) next = insertZipBytes(sheet, "</sheetData>", block, true);
      const patched = next ? patchStoredZipEntry(bytes, "xl/worksheets/sheet1.xml", next) : null;
      if (patched) bytes = patched;
      else {
        const zip = await loadFflate();
        if (zip) {
          const files = zip.unzipSync(bytes);
          const path = "xl/worksheets/sheet1.xml";
          if (files[path]) {
            let xml = zip.strFromU8(files[path]);
            const markup = worksheetDataValidationsXml(validations);
            if (xml.includes("<ignoredErrors")) xml = xml.replace("<ignoredErrors", markup + "<ignoredErrors");
            else if (xml.includes("</sheetData>")) xml = xml.replace("</sheetData>", "</sheetData>" + markup);
            else xml = xml.replace("</worksheet>", markup + "</worksheet>");
            files[path] = zip.strToU8(xml);
            bytes = zip.zipSync(files, { level: 0 }).slice();
          }
        }
      }
    }
    return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function appendClassListLookups(xlsx, wb) {
    const choice = classListChoiceLabels();
    const n = Math.max(choice.forms.length, choice.senior.length + 1);
    const rows = [];
    for (let i = 0; i < n; i++) {
      rows.push([
        choice.forms[i] || "",
        i < choice.senior.length ? choice.senior[i] : (i === choice.senior.length ? choice.bf : "")
      ]);
    }
    const ws = xlsx.utils.aoa_to_sheet(rows);
    xlsx.utils.book_append_sheet(wb, ws, "Lists");
    return choice;
  }

  function sheetLevelValidations(choice) {
    return [
      { sqref: "B1", formula1: "Lists!$A$1:$A$" + choice.forms.length },
      { sqref: "B2", formula1: "Lists!$B$1:$B$" + (choice.senior.length + 1) }
    ];
  }

  async function writeClassListWorkbook(aoa, filename, validations) {
    const xlsx = await loadSheetJs();
    if (!xlsx) {
      const lines = aoa.map((row) => row.map(csvCell).join(","));
      downloadBlob(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }), filename.replace(/\.xlsx$/, ".csv"));
      return;
    }
    const ws = xlsx.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 28 }, { wch: 36 }, { wch: 22 }, { wch: 16 }];
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Class list");
    const choice = appendClassListLookups(xlsx, wb);
    const blob = await workbookToBlob(xlsx, wb, validations || sheetLevelValidations(choice));
    downloadBlob(blob, filename);
  }

  function blankClassListRows(n) {
    const rows = [];
    for (let i = 0; i < n; i++) rows.push(["", "", "", ""]);
    return rows;
  }

  async function exportClassListTemplate() {
    const choice = classListChoiceLabels();
    const aoa = [
      [t("年級 / Form", "Form"), choice.forms[2] || choice.forms[0]],
      [t("科目 / Subject", "Subject"), choice.senior[1] || choice.senior[0]],
      [t("在第 7 列起貼上學生名單，或改寫例子。學號請填 5101 或 5A01（學號已包含班別）。備註寫「例子」的列不會入帳。再上載同一年級和科目會取代該組。", "Paste the name list from row 7, or edit the examples. Use a full class no. such as 5101 or 5A01; the number already includes the class. Rows marked 例子 are not imported. Uploading the same form and subject again replaces that group.")],
      [t("學號", "Class no."), t("真實姓名", "Real name"), t("暱稱", "Nickname"), t("備註", "Note")],
      ["5A01", "CHAN Tai Man（例子）", "Alex", "例子"],
      ["5A02", "陳小明（例子）", "Ming", "例子"]
    ].concat(blankClassListRows(40));
    await writeClassListWorkbook(aoa, "class-list-template.xlsx");
  }

  async function exportCurrentClassList() {
    const rows = filteredClassList();
    const forms = {};
    const subjects = {};
    rows.forEach((row) => {
      forms[row.form] = true;
      subjects[row.subject] = true;
    });
    const oneGroup = Object.keys(forms).length <= 1 && Object.keys(subjects).length <= 1;
    const choice = classListChoiceLabels();
    const stamp = (studentRosterForm || "all") + "-" + (studentRosterSubject || "all");
    if (oneGroup) {
      const formId = Object.keys(forms)[0] || studentRosterForm || "5";
      const subjectId = Object.keys(subjects)[0] || studentRosterSubject || "BAFS-ENG";
      const formLabelText = formLabel(formId) || choice.forms[2];
      const subjectLabelText = subjectLabel(subjectId) || choice.senior[0];
      const aoa = [
        [t("年級 / Form", "Form"), formLabelText],
        [t("科目 / Subject", "Subject"), subjectLabelText],
        [t("在第 5 列起可繼續貼上或加入學號。請填完整學號，例如 5101 或 5A01。備註寫「例子」的列不會入帳。", "Add or paste class numbers from row 5. Use a full class no. such as 5101 or 5A01. Rows marked 例子 are not imported.")],
        [t("學號", "Class no."), t("真實姓名", "Real name"), t("暱稱", "Nickname"), t("備註", "Note")]
      ].concat(rows.map((row) => [row.stno, row.realName || "", row.name || "", ""])).concat(blankClassListRows(30));
      await writeClassListWorkbook(aoa, "class-list-" + stamp + ".xlsx");
      return;
    }
    const header = [
      t("年級 / Form", "Form"),
      t("科目 / Subject", "Subject"),
      t("學號", "Class no."),
      t("真實姓名", "Real name"),
      t("暱稱", "Nickname")
    ];
    const aoa = [header].concat(rows.map((row) => [
      formLabel(row.form),
      subjectLabel(row.subject),
      row.stno,
      row.realName || "",
      row.name || ""
    ])).concat(blankClassListRows(30).map(() => ["", "", "", "", ""]));
    const xlsx = await loadSheetJs();
    if (!xlsx) {
      await writeClassListWorkbook(aoa, "class-list-" + stamp + ".xlsx", []);
      return;
    }
    const ws = xlsx.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 28 }, { wch: 18 }];
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, "Class list");
    const lists = appendClassListLookups(xlsx, wb);
    const last = Math.max(aoa.length, 2);
    const blob = await workbookToBlob(xlsx, wb, [
      { sqref: "A2:A" + last, formula1: "Lists!$A$1:$A$" + lists.forms.length },
      { sqref: "B2:B" + last, formula1: "Lists!$B$1:$B$" + (lists.senior.length + 1) }
    ]);
    downloadBlob(blob, "class-list-" + stamp + ".xlsx");
  }

  async function parseClassListFile(file) {
    const name = String((file && file.name) || "").toLowerCase();
    if (/\.xlsx?$/.test(name)) {
      const xlsx = await loadSheetJs();
      if (!xlsx) throw new Error("xlsx");
      const buf = await file.arrayBuffer();
      const wb = xlsx.read(new Uint8Array(buf), { type: "array", cellDates: false, raw: false });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const table = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
      return rowsFromClassListTable(table);
    }
    const buf = await file.arrayBuffer();
    return rowsFromClassListTable(parseDelimited(decodeRosterText(buf)));
  }

  function applyClassListRoster(rows) {
    const created = [];
    const kept = [];
    (rows || []).forEach((row) => {
      const stno = String(row && row.stno || "");
      if (!stno) return;
      const acc = roster.find((a) => a && String(a.stno) === stno);
      if (acc) {
        kept.push(stno);
        if (!String(acc.realName || "").trim() && row.realName) acc.realName = row.realName;
        if (!String(acc.name || "").trim() && row.name) acc.name = row.name;
        acc.subjects = clampSubjectsToForm(normalizeSubjects(acc.subjects).concat([row.subject]), row.form);
        return;
      }
      roster.push({
        stno,
        name: row.name || "",
        realName: row.realName || "",
        subjects: clampSubjectsToForm([row.subject], row.form),
        createdAt: new Date().toISOString()
      });
      created.push(stno);
    });
    return { created, kept };
  }

  async function setClassListNickname(stno, subject, name) {
    const want = String(stno || "");
    const subj = normalizeSubjectId(subject);
    const next = String(name || "").trim().slice(0, 80);
    const applyLocal = () => {
      (state.classLists || []).forEach((row) => {
        if (row && String(row.stno) === want) row.name = next;
      });
      const acc = roster.find((a) => a && String(a.stno) === want);
      if (acc) acc.name = next;
      saveState(state);
    };
    if (isLocalUiPreview()) {
      applyLocal();
      return true;
    }
    const remote = await api({ op: "setClassListName", stno: want, subject: subj, name: next });
    if (!cloudSynced(remote) || !remote.state) return false;
    state = isolateTeacherState(mergeState(state, remote));
    if (Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
    saveState(state);
    applyLocal();
    return true;
  }

  async function teacherSetClassList(rows) {
    if (!canManageStudents()) return { ok: false, error: "forbidden" };
    if (!rows.length) return { ok: false, error: "empty" };
    if (rows.length > 2000) return { ok: false, error: "size" };
    if (isLocalUiPreview()) {
      const groups = new Set(rows.map((row) => row.form + "|" + row.subject));
      const keptLists = officialRows().filter((row) => row && !groups.has(row.form + "|" + row.subject));
      state.classLists = keptLists.concat(rows);
      saveState(state);
      const pack = applyClassListRoster(rows);
      return { ok: true, count: rows.length, created: pack.created, kept: pack.kept, mode: "local" };
    }
    try {
      const remote = await api({ op: "setClassList", rows });
      if (remote && remote.ok) {
        if (remote.state) {
          state = isolateTeacherState(mergeState(state, remote));
          saveState(state);
          if (Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
        }
        applySyncResult(remote);
        return {
          ok: true,
          count: Number(remote.count) || rows.length,
          created: Array.isArray(remote.created) ? remote.created : [],
          kept: Array.isArray(remote.kept) ? remote.kept : []
        };
      }
      if (remote && remote.error) return { ok: false, error: remote.error };
    } catch {}
    return { ok: false, error: "server" };
  }

  function renderStudents(panel) {
    const list = filteredRoster();
    const official = filteredClassList();
    const fullEdit = canManageStudents();
    const canEdit = canEditStudentNames();
    panel.innerHTML =
      "<h2>" + t("官方班名單", "Official class list") + "</h2>" +
      '<p class="hint">' + (fullEdit
        ? t("先下載空白範本。用下拉選單選年級和科目，再把學號和姓名貼到例子下面。學號請填 5101 或 5A01（已包含班別）。上載後整份名單會套用到該年級和科目，並用在「學生呈交與成績」：未交的人會列出來，包括尚未註冊帳戶的學生。已有帳戶不會重複建立；尚未註冊的才會新增，初始密碼是學號。備註寫「例子」的列不會入帳。再上載同一年級＋同一科目會更新該組名單。暱稱可在表內直接更改。", "Download the blank template. Pick form and subject from the dropdowns, then paste class numbers and names under the examples. Use a full class no. such as 5101 or 5A01; the number already includes the class. After upload, the list is saved for that form and subject and used on Student Submissions and Results, including students who have not registered. Existing accounts are not created again. Students without an account are added, and their first password is their class no. Rows marked 例子 are not imported. Uploading the same form and subject again updates that group. Nicknames can be edited in the table.")
        : t("官方班名單由 Sam Wong 設定。這裡只顯示你任教的年級＋科目。成績表會列出名單上尚未繳交的學生。你可在表內更改暱稱。", "Sam Wong sets the official class list. This page shows the form and subject pairs you teach. The results table includes students on the list who have not submitted. You can change nicknames in the table.")) + "</p>" +
      studentRosterFilterHtml() +
      (fullEdit
        ? '<div class="actions stu-bulk">' +
          '<button type="button" class="btn primary" id="t-class-tpl">' + t("下載空白範本", "Download blank template") + "</button>" +
          '<button type="button" class="btn" id="t-class-dl">' + t("下載現有名單", "Download current list") + "</button>" +
          '<button type="button" class="btn" id="t-class-ul">' + t("上載官方名單", "Upload official list") + "</button>" +
          '<input id="t-class-file" type="file" accept=".xlsx,.xls,.csv,.txt" hidden>' +
        "</div>"
        : "") +
      (!official.length
        ? '<p class="warn">' + t("這個篩選尚未有官方名單。", "No official list for this filter yet.") + "</p>"
        : '<div class="table-wrap"><table class="stu-admin"><thead><tr>' +
          "<th>" + t("學號", "Class no.") + "</th>" +
          "<th>" + t("年級", "Form") + "</th>" +
          "<th>" + t("科目", "Subject") + "</th>" +
          "<th>" + t("暱稱", "Nickname") + "</th>" +
          "<th>" + t("真實姓名", "Real name") + "</th>" +
          "</tr></thead><tbody>" +
          official.map((row) =>
            "<tr>" +
              "<td>" + escapeHtml(stnoLabel(row.stno)) + "</td>" +
              "<td>" + escapeHtml(formLabel(row.form)) + "</td>" +
              "<td>" + escapeHtml(subjectLabel(row.subject)) + "</td>" +
              '<td><input class="nick-edit" data-stno="' + escapeHtml(row.stno) + '" data-subject="' + escapeHtml(row.subject) + '" data-saved="' + escapeHtml(row.name || "") + '" maxlength="80" aria-label="' + escapeHtml(t("暱稱", "Nickname")) + '" value="' + escapeHtml(row.name || "") + '"></td>' +
              "<td>" + escapeHtml(row.realName || "—") + "</td>" +
            "</tr>"
          ).join("") +
          "</tbody></table></div>") +
      "<h2>" + t("已註冊學生", "Registered students") + "</h2>" +
      '<p class="hint">' + (fullEdit
        ? t("可改學號、暱稱、真實姓名、科目或重設密碼。改學號會一併搬遷該生已交的卷與成績。學生自己不能改科目。刪除帳戶不會清走已交的成績。", "You can change class no., nickname, real name, subjects or reset a password. Changing the class no. moves that student’s scripts and scores with it. Students cannot change their subject later. Removing an account does not delete submitted scores.")
        : canEdit
        ? t("可改暱稱及真實姓名。學號、科目和密碼請由指定老師處理。", "You can change nickname and real name. Class no., subjects and passwords are handled by the designated teacher.")
        : t("只可查看名冊。新增、修改或刪除學生資料只限指定老師。", "View-only roster. Only the designated teacher can add, edit or remove student accounts.")) + "</p>" +
      (canEdit
        ? '<div class="actions stu-bulk">' +
          '<button type="button" class="btn primary" id="t-stu-dl">' + t("下載名冊 Excel", "Download roster Excel") + "</button>" +
          '<button type="button" class="btn" id="t-stu-ul">' + t("上載已改名冊", "Upload edited roster") + "</button>" +
          '<input id="t-stu-file" type="file" accept=".xlsx,.xls,.csv,.txt" hidden>' +
        "</div>" +
          '<p class="hint">' + t("先下載，在「真實姓名」欄按學號填上，再上載。空白不會清走已有姓名。不要改學號欄。下載只含目前篩選的學生。", "Download first, fill Real name by class no., then upload. Blank cells do not clear a name already saved. Do not change the class-no. column. The file includes only the students in the current filter.") + "</p>"
        : "") +
      (currentRoster().length === 0
        ? '<p class="warn">' + t("尚未有學生註冊。學生在登入頁建立帳戶後會出現在這裡。", "No student has registered yet. Accounts appear here after they sign up.") + "</p>"
        : !list.length
        ? '<p class="warn">' + t("沒有符合篩選的學生。", "No students match this filter.") + "</p>"
        : '<div class="table-wrap"><table class="stu-admin"><thead><tr>' +
          "<th>" + t("學號", "Class no.") + "</th>" +
          "<th>" + t("年級", "Form") + "</th>" +
          "<th>" + t("暱稱", "Nickname") + "</th>" +
          "<th>" + t("真實姓名", "Real name") + "</th>" +
          "<th>" + t("科目", "Subjects") + "</th>" +
          (canEdit ? "<th></th>" : "") +
          "</tr></thead><tbody>" +
          list.map((a) =>
            '<tr data-stno="' + escapeHtml(a.stno) + '">' +
              "<td>" + escapeHtml(stnoLabel(a.stno)) + "</td>" +
              "<td>" + escapeHtml(formLabel(formOfStno(a.stno))) + "</td>" +
              "<td>" + escapeHtml(a.name || "—") + "</td>" +
              "<td>" + escapeHtml(a.realName || "—") + "</td>" +
              "<td>" + escapeHtml(subjectsLabel(a.subjects)) + "</td>" +
              (canEdit ? '<td><button type="button" class="btn" data-edit="' + escapeHtml(a.stno) + '">' + t("編輯", "Edit") + "</button></td>" : "") +
            "</tr>"
          ).join("") +
          "</tbody></table></div>") +
      (canEdit ? '<div id="t-stu-edit"></div>' : "");
    const gradeSel = $("t-stu-grade");
    const subjSel = $("t-stu-subj-filter");
    const applyFilter = () => {
      studentRosterForm = normalizeForm(gradeSel && gradeSel.value) || "";
      studentRosterSubject = normalizeSubjectId(subjSel && subjSel.value) || "";
      if (studentRosterForm && studentRosterSubject && !subjectAllowedForForm(studentRosterSubject, studentRosterForm)) {
        studentRosterSubject = "";
      }
      persistStudentRosterFilters();
      const keep = $("t-stu-form") ? ($("t-stu-stno-cur") ? $("t-stu-stno-cur").value : "") : "";
      renderStudents(panel);
      if (keep) paintStudentEditor(keep);
    };
    if (gradeSel) gradeSel.onchange = applyFilter;
    if (subjSel) subjSel.onchange = applyFilter;
    panel.querySelectorAll("input.nick-edit").forEach((inp) => {
      const saveNick = async () => {
        const next = String(inp.value || "").trim();
        const saved = String(inp.getAttribute("data-saved") || "");
        if (next === saved || inp.disabled) return;
        const stno = inp.getAttribute("data-stno") || "";
        inp.disabled = true;
        const ok = await setClassListNickname(stno, inp.getAttribute("data-subject") || "", next);
        inp.disabled = false;
        if (!ok) {
          inp.value = saved;
          status(t("未能儲存暱稱，請再試。", "Could not save the nickname. Try again."), true);
          return;
        }
        panel.querySelectorAll('input.nick-edit[data-stno="' + stno + '"]').forEach((el) => {
          el.value = next;
          el.setAttribute("data-saved", next);
        });
        const reg = panel.querySelector('tr[data-stno="' + stno + '"]');
        if (reg && reg.cells && reg.cells[2]) reg.cells[2].textContent = next || "—";
        status(t("已更新 " + stno + " 的暱稱。", "Updated the nickname for " + stno + "."));
      };
      inp.onchange = () => saveNick();
      inp.onkeydown = (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        inp.blur();
      };
    });
    if ($("t-class-tpl")) {
      $("t-class-tpl").onclick = () => {
        exportClassListTemplate().then(() => {
          status(t("已下載空白範本。請在 Class list 工作表填名單，再上載。", "Blank template downloaded. Fill the Class list sheet, then upload."));
        }).catch(() => {
          status(t("未能下載範本。", "Could not download the template."), true);
        });
      };
    }
    if ($("t-class-dl")) {
      $("t-class-dl").onclick = () => {
        exportCurrentClassList().then(() => {
          status(t("已下載目前篩選的官方名單。", "Downloaded the official list for the current filter."));
        }).catch(() => {
          status(t("未能下載官方名單。", "Could not download the official list."), true);
        });
      };
    }
    if ($("t-class-ul") && $("t-class-file")) {
      $("t-class-ul").onclick = () => $("t-class-file").click();
      $("t-class-file").onchange = async (ev) => {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) return;
        status(t("正在讀取官方名單…", "Reading official list…"));
        let pack;
        try {
          pack = await parseClassListFile(file);
        } catch {
          status(t("無法讀取這個檔。請用空白範本，或另存 CSV 再試。", "Could not read that file. Use the blank template, or save as CSV and try again."), true);
          return;
        }
        const rows = pack.rows || [];
        const skipped = pack.skipped || [];
        if (!rows.length) {
          status(pack.examples
            ? t("只找到例子。請在例子下面貼上學生，或清走備註欄的「例子」。", "Only the examples were found. Paste students under them, or clear 例子 in the note column.")
            : (skipped.length
              ? skipped.slice(0, 4).join(" ")
              : t("檔案沒有可入帳的學生。", "The file has no students to save.")), true);
          return;
        }
        const skipNote = skipped.length
          ? t(" 略過 ", " Skipped ") + skipped.length + t(" 列。", " rows.")
          : "";
        const have = new Set(currentRoster().map((a) => String(a.stno)));
        const fresh = rows.filter((row) => !have.has(String(row.stno)));
        const known = rows.length - fresh.length;
        const ok = await appConfirm(
          t(
            "將套用官方名單：" + classListGroupSummary(rows) + "。名單會記在底層，並用在「學生呈交與成績」，未交的學生（包括尚未註冊的）都會列出。已有帳戶 " + known + " 人不會重複建立。尚未註冊 " + fresh.length + " 人會新增帳戶，初始密碼是學號。其他年級和科目保持不變。",
            "This applies the official list: " + classListGroupSummary(rows) + ". The list is saved and used on Student Submissions and Results, so students who have not submitted are listed even if they have no account. " + known + " existing accounts stay as they are. " + fresh.length + " students without an account will be added; their first password is their class no. Other forms and subjects stay as they are."
          ) + skipNote,
          { ok: t("套用名單", "Apply list"), cancel: t("取消", "Cancel") }
        );
        if (!ok) return;
        status(t("正在儲存官方名單…", "Saving official list…"));
        const result = await teacherSetClassList(rows);
        if (!result.ok) {
          status(authErrorText(result.error), true);
          return;
        }
        const made = Array.isArray(result.created) ? result.created.length : fresh.length;
        const left = Array.isArray(result.kept) ? result.kept.length : known;
        status(t(
          "已套用官方名單：" + classListGroupSummary(rows) + "。新增帳戶 " + made + " 人（初始密碼是學號）。已有帳戶 " + left + " 人保持不變。成績表會列出尚未交卷的學生。",
          "Official list applied: " + classListGroupSummary(rows) + ". Added " + made + " accounts (first password is the class no.). " + left + " existing accounts were left as they are. The results table lists students who have not submitted."
        ) + skipNote);
        renderTeacher();
      };
    }
    if ($("t-stu-dl")) $("t-stu-dl").onclick = () => {
      exportStudentRoster().then(() => {
        status(t("已下載名冊。請填「真實姓名」後再上載。", "Roster downloaded. Fill Real name, then upload."));
      }).catch(() => {
        status(t("未能下載名冊。", "Could not download the roster."), true);
      });
    };
    if ($("t-stu-ul") && $("t-stu-file")) {
      $("t-stu-ul").onclick = () => $("t-stu-file").click();
      $("t-stu-file").onchange = async (ev) => {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) return;
        status(t("正在讀取名冊…", "Reading roster…"));
        let rows;
        try {
          rows = await parseStudentRosterFile(file);
        } catch {
          status(t("無法讀取這個檔。請用下載的 Excel，或另存 CSV 再試。", "Could not read that file. Use the downloaded Excel, or save as CSV and try again."), true);
          return;
        }
        const pack = studentRosterPatches(rows);
        if (!pack.patches.length) {
          const miss = pack.missing.length
            ? t("找不到學號：", "Class no. not found: ") + pack.missing.slice(0, 8).join("、")
            : t("沒有需要更新的姓名。空白列會略過。", "Nothing to update. Blank cells are skipped.");
          status(miss, true);
          return;
        }
        const missNote = pack.missing.length
          ? t("　找不到 ", "  Missing ") + pack.missing.length + t(" 個學號。", " class no.")
          : "";
        const ok = await appConfirm(
          t("將更新 ", "Update ") + pack.patches.length + t(" 名學生的資料（主要是真實姓名）。", " students (mainly real names).") + missNote,
          { ok: t("確定更新", "Update"), cancel: t("取消", "Cancel") }
        );
        if (!ok) return;
        status(t("正在更新學生資料…", "Updating students…"));
        const result = await teacherBulkUpdateStudents(pack.patches);
        if (!result.ok) {
          status(authErrorText(result.error), true);
          return;
        }
        const extraMiss = (result.missing || []).length;
        status(
          t("已更新 ", "Updated ") + (result.updated || 0) + t(" 名學生。", " students.") +
          (extraMiss ? t(" 找不到 ", " Missing ") + extraMiss + t(" 個學號。", " class no.") : "")
        );
        renderTeacher();
      };
    }
    panel.onclick = (e) => {
      if (!canEdit) return;
      const btn = e.target.closest("[data-edit]");
      if (!btn) return;
      paintStudentEditor(btn.getAttribute("data-edit"));
    };
  }

  function paintStudentEditor(stno) {
    const box = $("t-stu-edit");
    if (!box) return;
    const acc = currentRoster().find((a) => a.stno === stno);
    if (!acc) {
      box.innerHTML = "";
      return;
    }
    const fullEdit = canManageStudents();
    box.innerHTML =
      '<form class="card stu-edit" id="t-stu-form">' +
        '<input type="hidden" id="t-stu-stno-cur" value="' + escapeHtml(acc.stno) + '">' +
        "<h3>" + t("編輯 ", "Edit ") + escapeHtml(stnoLabel(acc.stno)) + "</h3>" +
        (fullEdit
          ? "<label>" + t("學號", "Class no.") +
            '<input id="t-stu-stno" type="text" maxlength="8" value="' + escapeHtml(acc.stno) + '" placeholder="4101 / 4A01"></label>' +
            '<p class="hint">' + t("可填 4101 或 4A01。改學號會把該生已交卷與成績一併搬過去。", "Enter 4101 or 4A01. Changing it moves this student’s scripts and scores.") + "</p>"
          : '<p class="hint">' + t("學號 ", "Class no. ") + escapeHtml(stnoLabel(acc.stno)) + "</p>") +
        "<label>" + t("暱稱", "Nickname") +
          '<input id="t-stu-name" type="text" maxlength="80" value="' + escapeHtml(acc.name || "") + '"></label>' +
        "<label>" + t("真實姓名", "Real name") +
          '<input id="t-stu-real" type="text" maxlength="80" value="' + escapeHtml(acc.realName || "") + '"></label>' +
        (fullEdit
          ? "<p class='hint'>" + t("科目", "Subjects") + "</p>" +
            '<div id="t-stu-subj-box">' + subjectPickHtml("t-stu", acc.subjects, formOfStno(acc.stno)) + "</div>" +
            "<label>" + t("新密碼（留空則不改）", "New password (leave blank to keep)") +
            '<input id="t-stu-pass" type="password" autocomplete="off"></label>'
          : "") +
        '<div class="actions">' +
          '<button type="submit" class="btn primary">' + t("儲存學生資料", "Save student") + "</button>" +
          (fullEdit ? '<button type="button" class="btn danger" id="t-stu-del">' + t("刪除帳戶", "Remove account") + "</button>" : "") +
        "</div>" +
        '<p id="t-stu-msg" hidden></p>' +
      "</form>";
    const refreshSubjects = () => {
      const next = normalizeStno($("t-stu-stno") && $("t-stu-stno").value) || acc.stno;
      const host = $("t-stu-subj-box");
      const picked = readSubjectPicks("t-stu");
      if (host) host.innerHTML = subjectPickHtml("t-stu", picked.length ? picked : acc.subjects, formOfStno(next));
    };
    if ($("t-stu-stno")) $("t-stu-stno").oninput = refreshSubjects;
    box.querySelector("#t-stu-form").onsubmit = async (e) => {
      e.preventDefault();
      const nextStno = fullEdit ? normalizeStno($("t-stu-stno").value) : acc.stno;
      const msg = $("t-stu-msg");
      if (!nextStno) {
        msg.hidden = false;
        msg.style.color = "var(--danger)";
        msg.textContent = authErrorText("stno");
        return;
      }
      if (fullEdit && nextStno !== acc.stno) {
        const ok = await appConfirm(
          t("確定把學號由 ", "Change class no. from ") + stnoLabel(acc.stno) + t(" 改為 ", " to ") + stnoLabel(nextStno) + t("？該生已交卷與成績會一併搬遷。", "? This student’s scripts and scores will move with it."),
          { ok: t("確定更改", "Change"), cancel: t("取消", "Cancel") }
        );
        if (!ok) return;
      }
      const subjects = fullEdit
        ? clampSubjectsToForm(readSubjectPicks("t-stu"), formOfStno(nextStno))
        : normalizeSubjects(acc.subjects);
      const result = await teacherSaveStudent(acc.stno, {
        nextStno,
        name: $("t-stu-name").value.trim(),
        realName: $("t-stu-real").value.trim(),
        subjects,
        password: fullEdit && $("t-stu-pass") ? $("t-stu-pass").value : ""
      });
      msg.hidden = false;
      if (!result.ok) {
        msg.style.color = "var(--danger)";
        msg.textContent = result.error === "subjects"
          ? t("請至少選一個科目。", "Choose at least one subject.")
          : result.error === "exists"
            ? t("這個學號已有帳戶。", "That class no. already has an account.")
            : authErrorText(result.error);
        return;
      }
      status(t("已儲存學生資料。", "Student details saved."));
      renderTeacher();
    };
    if ($("t-stu-del")) $("t-stu-del").onclick = async () => {
      if (!confirm(t("刪除此學生帳戶？學號 ", "Remove this student account? Class no. ") + stnoLabel(acc.stno))) return;
      await teacherDeleteStudent(acc.stno);
      renderTeacher();
    };
  }

  async function teacherSaveStudent(stno, patch) {
    if (!canEditStudentNames()) return { ok: false, error: "forbidden" };
    const fullEdit = canManageStudents();
    const subjects = normalizeSubjects(patch.subjects);
    if (fullEdit && !subjects.length) return { ok: false, error: "subjects" };
    const nextStno = fullEdit ? (normalizeStno(patch.nextStno) || stno) : stno;
    try {
      const remote = await api(fullEdit ? {
        op: "updateStudent",
        stno,
        nextStno,
        name: patch.name || "",
        realName: patch.realName || "",
        subjects,
        password: patch.password || ""
      } : {
        op: "updateStudent",
        stno,
        name: patch.name || "",
        realName: patch.realName || ""
      });
      if (remote && remote.ok) {
        if (remote.state) {
          state = isolateTeacherState(mergeState(state, remote));
          saveState(state);
          if (Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
          if (Array.isArray(remote.state.teachers)) teacherList = remote.state.teachers.slice();
        } else {
          const i = roster.findIndex((a) => a.stno === stno);
          const row = {
            stno: nextStno,
            name: patch.name || "",
            realName: patch.realName || "",
            subjects: fullEdit ? subjects : (i >= 0 ? roster[i].subjects : subjects),
            createdAt: i >= 0 ? roster[i].createdAt : ""
          };
          if (i >= 0) roster[i] = { ...roster[i], ...row };
          else roster.push(row);
        }
        applySyncResult(remote);
        return { ok: true, cloud: remote.mode !== "local" };
      }
      if (remote && remote.mode === "local") return localUpdateStudent(stno, patch);
      if (remote && remote.error) return { ok: false, error: remote.error };
    } catch {}
    return localUpdateStudent(stno, patch);
  }

  async function teacherDeleteStudent(stno) {
    if (!canManageStudents()) return { ok: false, error: "forbidden" };
    try {
      const remote = await api({ op: "deleteStudent", stno });
      if (remote && remote.ok) {
        if (remote.state && Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
        else roster = roster.filter((a) => a.stno !== stno);
        applySyncResult(remote);
        return { ok: true };
      }
    } catch {}
    return localDeleteStudent(stno);
  }

  function localRemapStno(from, to) {
    const retarget = (row) => {
      if (row && String(row.stno || "") === from) row.stno = to;
    };
    (state.mcSubmissions || []).forEach(retarget);
    (state.pdfSubmissions || []).forEach(retarget);
    (state.writtenScores || []).forEach(retarget);
    (state.files || []).forEach(retarget);
    (state.assignments || []).forEach((a) => {
      if (!a) return;
      if (Array.isArray(a.returnedStnos)) {
        a.returnedStnos = a.returnedStnos.map((s) => (String(s) === from ? to : s));
      }
      if (Array.isArray(a.correctedStnos)) {
        a.correctedStnos = a.correctedStnos.map((s) => (String(s) === from ? to : s));
      }
    });
    try { saveState(state); } catch {}
  }

  async function localUpdateStudent(stno, patch) {
    if (!canEditStudentNames()) return { ok: false, error: "forbidden" };
    const list = loadLocalAccounts();
    const acc = list.find((a) => a.stno === stno);
    if (!acc) return { ok: false, error: "missing" };
    const fullEdit = canManageStudents();
    const subjects = normalizeSubjects(patch.subjects);
    if (fullEdit && !subjects.length) return { ok: false, error: "subjects" };
    const nextStno = fullEdit ? (normalizeStno(patch.nextStno) || stno) : stno;
    if (nextStno !== stno) {
      if (list.some((a) => a.stno === nextStno)) return { ok: false, error: "exists" };
      acc.stno = nextStno;
      localRemapStno(stno, nextStno);
    }
    acc.name = patch.name || "";
    acc.realName = patch.realName || "";
    if (fullEdit) {
      acc.subjects = clampSubjectsToForm(subjects, formOfStno(nextStno));
      if (patch.password) {
        if (String(patch.password).length < 4) return { ok: false, error: "password" };
        const hashed = await hashPassword(patch.password);
        acc.salt = hashed.salt;
        acc.hash = hashed.hash;
      }
    }
    saveLocalAccounts(list);
    const i = roster.findIndex((a) => a.stno === stno || a.stno === nextStno);
    const row = { stno: nextStno, name: acc.name, realName: acc.realName || "", subjects: acc.subjects, createdAt: acc.createdAt || "" };
    if (i >= 0) roster[i] = row;
    else roster.push(row);
    return { ok: true, local: true };
  }

  function localDeleteStudent(stno) {
    if (!canManageStudents()) return { ok: false, error: "forbidden" };
    saveLocalAccounts(loadLocalAccounts().filter((a) => a.stno !== stno));
    roster = roster.filter((a) => a.stno !== stno);
    return { ok: true, local: true };
  }

  function teacherScopeLabel(rec) {
    const slots = teachingSlotsOf(rec);
    if (!slots.length) return t("不限年級 · 不限科目", "Any form · any subject");
    const byForm = {};
    slots.forEach((s) => {
      if (!byForm[s.form]) byForm[s.form] = [];
      byForm[s.form].push(subjectLabel(s.subject));
    });
    return Object.keys(byForm).sort().map((f) => formLabel(f) + "：" + byForm[f].join("、")).join("；");
  }

  function renderTeachers(panel) {
    if (!canManageTeachers()) {
      renderStudents(panel);
      return;
    }
    const list = (teacherList || []).slice().sort((a, b) => String(a.user || "").localeCompare(String(b.user || "")));
    panel.innerHTML =
      "<h2>" + t("老師", "Teachers") + "</h2>" +
      '<p class="hint">' + t("任教範圍以「年級＋科目」為一組。例如只勾中六經濟(中文)，不會同時教中四經濟(中文)。全部不勾＝暫不限制。每位老師只看到自己建立的功課／測驗。", "Teaching scope is one form plus one subject. Ticking Form 6 ECON (Chinese) does not include Form 4. Leave every box unticked for no limit. Each teacher only sees assignments they created.") + "</p>" +
      (list.length
        ? '<div class="table-wrap"><table class="stu-admin"><thead><tr>' +
          "<th>" + t("帳戶", "Account") + "</th>" +
          "<th>" + t("名稱", "Name") + "</th>" +
          "<th>" + t("任教範圍", "Teaching scope") + "</th>" +
          "<th></th>" +
          "</tr></thead><tbody>" +
          list.map((rec) => {
            const admin = teacherKey(rec.user) === teacherKey(TEACHER_USER);
            return '<tr>' +
              "<td>" + escapeHtml(rec.user || "") + "</td>" +
              "<td>" + escapeHtml(rec.name || rec.user || "") + "</td>" +
              "<td>" + (admin ? t("全部年級／科目（管理員）", "All forms / subjects (admin)") : escapeHtml(teacherScopeLabel(rec))) + "</td>" +
              "<td>" + (admin ? "" : '<button type="button" class="btn" data-tedit="' + escapeHtml(rec.user) + '">' + t("編輯", "Edit") + "</button>") + "</td>" +
            "</tr>";
          }).join("") +
          "</tbody></table></div>"
        : '<p class="warn">' + t("尚未從雲端載入老師名單。請重新整理。", "Teacher list is not loaded yet. Refresh the page.") + "</p>") +
      '<div id="t-tch-edit"></div>';
    panel.onclick = (e) => {
      const btn = e.target.closest("[data-tedit]");
      if (!btn) return;
      paintTeacherEditor(btn.getAttribute("data-tedit"));
    };
  }

  function paintTeacherEditor(user) {
    const box = $("t-tch-edit");
    if (!box) return;
    const rec = (teacherList || []).find((x) => teacherKey(x.user) === teacherKey(user));
    if (!rec || teacherKey(rec.user) === teacherKey(TEACHER_USER)) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML =
      '<form class="card stu-edit" id="t-tch-form">' +
        "<h3>" + t("編輯 ", "Edit ") + escapeHtml(rec.user) + "</h3>" +
        "<p class='hint'>" + t("任教的年級＋科目", "Forms and subjects taught") + "</p>" +
        scopePickHtml("t-tch", teachingSlotsOf(rec)) +
        '<div class="actions">' +
          '<button type="submit" class="btn primary">' + t("儲存任教範圍", "Save teaching scope") + "</button>" +
        "</div>" +
        '<p id="t-tch-msg" hidden></p>' +
      "</form>";
    box.querySelector("#t-tch-form").onsubmit = async (e) => {
      e.preventDefault();
      const msg = $("t-tch-msg");
      const slots = readScopePicks("t-tch");
      if (isLocalUiPreview()) {
        rec.slots = slots;
        rec.forms = [];
        rec.subjects = [];
        slots.forEach((s) => {
          if (rec.forms.indexOf(s.form) < 0) rec.forms.push(s.form);
          if (rec.subjects.indexOf(s.subject) < 0) rec.subjects.push(s.subject);
        });
        status(t("已儲存任教範圍。", "Teaching scope saved."));
        renderTeacher();
        return;
      }
      const remote = await api({
        op: "updateTeacherScope",
        user: rec.user,
        slots
      });
      msg.hidden = false;
      if (!remote || remote.ok === false) {
        msg.style.color = "var(--danger)";
        msg.textContent = authErrorText((remote && remote.error) || "server");
        return;
      }
      if (remote.state) {
        state = isolateTeacherState(mergeState(state, remote));
        saveState(state);
        if (Array.isArray(remote.state.teachers)) teacherList = remote.state.teachers.slice();
        if (Array.isArray(remote.state.accounts)) roster = remote.state.accounts.map(rosterRowFromPublic);
      } else {
        rec.slots = slots;
        rec.forms = [];
        rec.subjects = [];
        slots.forEach((s) => {
          if (rec.forms.indexOf(s.form) < 0) rec.forms.push(s.form);
          if (rec.subjects.indexOf(s.subject) < 0) rec.subjects.push(s.subject);
        });
      }
      if (cloudSynced(remote)) cloudOk = true;
      status(t("已儲存任教範圍。", "Teaching scope saved."));
      renderTeacher();
    };
  }

  function renderPrint(panel) {
    panel.innerHTML =
      genericSheetCardHtml() +
      teacherAsgPickerHtml(t("列印哪一份已入系統的作業", "Print a saved assignment")) +
      '<p class="hint">' + t("列印時請用 A4、實際大小（100%），不要「符合頁面」。四角黑格必須印出。作答紙範本最多 6 頁，可先選頁數再列印或下載。", "Print on A4 at 100% actual size, not “fit to page”. Keep the four corner squares. The written template has up to 6 pages; choose how many to print or download.") + "</p>" +
      '<div class="actions">' +
        '<button type="button" class="btn primary" id="t-print-mc">' + t("列印 MC 答題紙", "Print MC sheet") + "</button>" +
        '<button type="button" class="btn" id="t-dl-mc">' + t("下載 MC PDF", "Download MC PDF") + "</button>" +
        writtenPagesSelectHtml("t-wr-pages") +
        '<button type="button" class="btn primary" id="t-print-wr">' + t("列印 PDF 作答紙", "Print written sheet") + "</button>" +
        '<button type="button" class="btn" id="t-dl-wr">' + t("下載作答紙 PDF", "Download written PDF") + "</button>" +
      "</div>" +
      '<div class="preview-wrap" id="t-preview"></div>';
    bindGenericSheetTools();
    bindTeacherAsgFilters(() => renderPrint(panel));
    bindAsgSelect(() => renderPrint(panel));
    const a = selectedAssignment("t-asg");
    const pv = $("t-preview");
    if (asgHasMc(a)) {
      sheetsForPrint(currentSpec(state, a, "mc")).forEach((sh) => {
        sh.classList.add("preview");
        placeSheet(pv, sh);
      });
    }
    if (asgHasWritten(a)) {
      sheetsForPrint(currentSpec(state, a, "written")).forEach((sh) => {
        sh.classList.add("preview");
        placeSheet(pv, sh);
      });
    }
    paintMcTools(a);
    paintWrittenTools(a);
    if ($("t-print-mc")) $("t-print-mc").onclick = () => printSpec("mc");
    if ($("t-dl-mc")) $("t-dl-mc").onclick = () => downloadSheetPdf("mc");
    if ($("t-print-wr")) $("t-print-wr").onclick = () => printSpec("written");
    if ($("t-dl-wr")) $("t-dl-wr").onclick = () => downloadSheetPdf("written");
    if ($("t-wr-pages")) $("t-wr-pages").onchange = () => renderPrint(panel);
  }

  function renderScan(panel) {
    panel.innerHTML =
      teacherAsgPickerHtml(t("批改哪一份作業", "Mark which assignment")) +
      '<div id="t-scan-return" class="actions"></div>' +
      '<div id="t-scan-hint"></div>' +
      '<div class="drop" id="t-drop"><strong>' + t("上載收回的 MC 紙（PNG／相片／PDF）", "Upload collected MC sheets (PNG / photo / PDF)") + "</strong>" +
        '<p>' + t("影印機掃描的多頁 PDF 或逐張 PNG／JPG 均可：一頁一人，每檔最多 100MB。系統會掃描入分。", "A multi-page scanner PDF or separate PNG / JPG files are fine: one student per page, 100MB each. The system scans and scores them.") + "</p>" +
        '<input id="t-file-mc" type="file" accept="' + SHEET_ACCEPT + '" multiple>' +
      "</div>" +
      '<div class="drop" id="t-drop-wr"><strong>' + t("上載收回的長題作答紙（PNG／相片／PDF）", "Upload collected written sheets (PNG / photo / PDF)") + "</strong>" +
        '<p>' + t("這份有長題時，上載的 PDF／圖檔會按學號錄入老師端。預覽頁可核對學號、讀取已塗分數並改滿分。發還後學生才看得到。", "If this assignment has written work, uploaded PDFs / images are filed by class no. Preview lets you check class no., read filled marks, and edit full marks. Students see them after you return scripts.") + "</p>" +
        '<input id="t-file-wr" type="file" accept="' + SHEET_ACCEPT + '" multiple>' +
      "</div>" +
      '<div class="actions">' +
        '<button type="button" class="btn" id="t-test">' + t("試機（合成一張已填紙）", "Self-test (synthetic filled sheet)") + "</button>" +
      "</div>" +
      '<div id="t-review"></div>';
    function fillScanHint() {
      const hint = $("t-scan-hint");
      const bar = $("t-scan-return");
      const asg = selectedAssignment("t-asg");
      if (bar) {
        if (!asg || asg._draft) {
          bar.innerHTML = "";
        } else {
          bar.innerHTML =
            '<button type="button" class="btn" id="scan-keypub">' +
              (asgAnswersPublished(asg) ? t("收回 MC 答案", "Hide MC answers") : t("發佈 MC 答案", "Publish MC answers")) +
            "</button>" +
            '<button type="button" class="btn" id="scan-return">' +
              (asgScriptsReturned(asg) ? t("收回已改卷", "Recall marked scripts") : t("發還已改卷", "Return marked scripts")) +
            "</button>";
          if ($("scan-keypub")) $("scan-keypub").onclick = () => toggleAssignmentFlag(asg, "answersPublished");
          if ($("scan-return")) $("scan-return").onclick = () => toggleAssignmentFlag(asg, "scriptsReturned");
        }
      }
      if (!hint) return;
      const bits = [];
      if (asg && asgPaperOnly(asg) && asgOpen(asg)) {
        bits.push('<p class="warn">' + t("這份設為只收紙本。請掃描學生交回的答題紙。", "This assignment is paper-only. Scan the sheets students handed in.") + "</p>");
      }
      if (asg && asgHasWritten(asg)) {
        bits.push('<p class="hint">' + t("長題：上載已收回的作答紙或相片。預覽時會讀官方卷評分欄的分數，並顯示這份的滿分（可改）。核對後確認入帳，分數與卷一併備好，再按「發還已改卷」學生才看得到。", "Written: upload collected sheets or photos. Preview reads marks from the official score column and shows this assignment’s full marks (editable). After you confirm, marks and scripts are ready; students see them after Return marked scripts.") + "</p>");
      } else {
        bits.push('<p class="hint">' + t("這份沒有長題。若要上載長題作答紙，請先在「作業與答案」勾選長題並儲存。", "This assignment has no written work. To file written scripts, turn on written questions under Assignment & Key and save.") + "</p>");
      }
      if (asgHasMc(asg)) {
        bits.push('<p class="hint">' + t("掃描已改好的 MC 紙，系統按卷上學號入帳。再按「發還已改卷」學生才看得到。", "Scan marked MC papers; the system files them by the class no. on the sheet. Students see them after Return marked scripts.") + "</p>");
      }
      hint.innerHTML = bits.join("");
      paintMcTools(asg);
      const wr = $("t-drop-wr");
      if (wr) wr.classList.toggle("off", !asgHasWritten(asg));
    }
    $("t-file-mc").onchange = (e) => processMcFiles(e.target.files, "teacher-scan");
    $("t-file-wr").onchange = (e) => processTeacherWrittenFiles(e.target.files);
    ["t-drop", "t-drop-wr"].forEach((id) => {
      const z = $(id);
      z.ondragover = (e) => { e.preventDefault(); z.classList.add("over"); };
      z.ondragleave = () => z.classList.remove("over");
      z.ondrop = (e) => {
        e.preventDefault();
        z.classList.remove("over");
        if (id === "t-drop-wr") processTeacherWrittenFiles(e.dataTransfer.files);
        else processMcFiles(e.dataTransfer.files, "teacher-scan");
      };
    });
    const filesHost = el("div", "t-files");
    filesHost.id = "t-files";
    panel.appendChild(filesHost);
    async function paintFiles() {
      try {
        state = await pullRemote(state);
        saveState(state);
      } catch {}
      const asg = selectedAssignment("t-asg");
      const recs = asg ? assignmentFileRecords(asg.id) : [];
      filesHost.innerHTML = "<h3>" + t("已保留的上載檔（學生／掃描）", "Kept uploads (student / scan)") + "</h3>" +
        '<p class="hint">' + t("學生上載的 PDF／相片會留在此，方便核實。只顯示已同步到雲端的原件。掃描已改卷後按學號入帳，發還後學生才看得到。", "Student PDFs/photos stay here for checking. Only originals synced to the cloud are listed. Scanned marked papers are filed by class no. and shown to students after you return them.") + "</p>" +
        fileListHtml(recs);
      bindFileList(filesHost, recs);
    }
    bindTeacherAsgFilters(() => renderScan(panel));
    bindAsgSelect(() => { fillScanHint(); paintFiles(); });
    fillScanHint();
    paintFiles();
    $("t-test").onclick = async () => {
      const r = await selfTest();
      status(r.pass
        ? t("試機通過：" + (r.cases || []).length + " 項（學號、功課編號、MC 與長題評分）。", "Self-test passed: " + (r.cases || []).length + " cases (class no., HW/UT, MC and written marks).")
        : t("試機未通過：", "Self-test failed: ") + ((r.cases || []).filter((c) => !c.pass).map((c) => c.name + " " + c.error).join("；") || ((r.read && r.read.stno) + " " + (r.read && r.read.hwCode))),
      !r.pass);
    };
    paintReview($("t-review"));
  }

  function paintReview(host) {
    if (!host) return;
    if (!lastReview.length) {
      host.innerHTML = "";
      return;
    }
    host.innerHTML = "<h3>" + t("今次辨識", "This batch") + "</h3>" + lastReview.map((r, i) => {
      if (!r.ok) return '<div class="rev bad">' + escapeHtml(r.file || "") + " — " + escapeHtml(r.message || "") + "</div>";
      const g = (r.assignmentId && state.assignments.find((a) => a.id === r.assignmentId)) || selectedAssignment("t-asg");
      const gr = g ? gradeAnswers(r.answers || [], g.key) : { score: "—", max: "" };
      return '<div class="rev">' +
        '<div><strong>' + escapeHtml(r.stno || "?") + "</strong> " + escapeHtml(r.stnoLabel || "") +
        (parseHwCode(r.hwCode) ? " · " + escapeHtml(hwDisplay(r.hwCode)) : "") +
        (r.hwOverride ? t(" · 已按所選作業入帳", " · filed under selected assignment") : "") +
        (r.hwRejected ? t(" · 編號不符，未入帳", " · homework no. mismatch, not filed") : "") +
        (r.kind === "written"
          ? (t(" · 作答紙", " · written") + (r.writtenOk && r.writtenScore != null
            ? " " + fmtMark(r.writtenScore) + "/" + fmtMark((g && writtenMaxOf(g)) || r.writtenMax || "")
            : t("（未入分）", " (no mark)")))
          : " · " + (gr.score != null ? gr.score + "/" + gr.max : "—")) +
        "</div>" +
        '<div class="muted">' + escapeHtml(r.file || "") + (r.flags && r.flags.length ? " · " + r.flags.join(", ") : "") + "</div>" +
        (r.answers && r.answers.length ? '<div class="ansline">' + r.answers.map((a, qi) => (qi + 1) + (a || "–")).join(" ") + "</div>" : "") +
      "</div>";
    }).join("");
  }

  function actionAsg(el, fallback) {
    const host = el && el.closest ? el.closest("[data-asg]") : null;
    const id = host ? String(host.getAttribute("data-asg") || "") : "";
    if (!id) return fallback || null;
    if (fallback && String(fallback.id) === id) return fallback;
    const hit = (state.assignments || []).find((a) => a && String(a.id) === id);
    return hit || fallback || null;
  }

  function rememberScoreRow(el, stno) {
    if (stno) scoresOpenStno = stno;
    const host = el && el.closest ? el.closest("tr[data-asg]") : null;
    const id = host ? String(host.getAttribute("data-asg") || "") : "";
    scoresOpenAsgId = scoresFocusStno ? id : "";
  }

  function scoresScopeAssignments() {
    readTeacherAsgFilters();
    return teacherAssignmentList(true);
  }

  function scoresScopeStudents() {
    const map = new Map();
    const add = (stno, name, realName) => {
      const id = String(stno || "").replace(/\.0$/, "").trim();
      if (!id) return;
      let rec = map.get(id);
      if (!rec) {
        rec = { stno: id, name: "", realName: "" };
        map.set(id, rec);
      }
      if (!rec.realName && realName) rec.realName = String(realName).trim();
      if (!rec.name && name) rec.name = String(name).trim();
    };
    const form = teacherAsgForm;
    const subject = teacherAsgSubject;
    officialRows().forEach((row) => {
      if (!classListVisible(row)) return;
      if (form && normalizeForm(row.form) !== form) return;
      if (subject && (normalizeSubjectId(row.subject) || "") !== subject) return;
      add(row.stno, row.name, row.realName);
    });
    scoresScopeAssignments().forEach((asg) => {
      scoreRoster(asg).forEach((s) => add(s.stno, s.name, ""));
    });
    return [...map.values()].sort((a, b) => String(a.stno).localeCompare(String(b.stno), undefined, { numeric: true }));
  }

  function studentPickLabel(stu) {
    if (!stu) return "";
    const name = (stu.realName || stu.name) ? displayStudentName(stu) : (lookupName(stu.stno) || "");
    return name ? (stu.stno + " · " + name) : String(stu.stno || "");
  }

  function studentMatchesQuery(stu, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return false;
    const bits = [stu.stno, stu.name, stu.realName, displayStudentName(stu), lookupName(stu.stno)];
    return bits.some((bit) => String(bit || "").toLowerCase().indexOf(q) >= 0);
  }

  function scoresFocusStudent() {
    if (!scoresFocusStno) return null;
    return scoresScopeStudents().find((s) => String(s.stno) === String(scoresFocusStno)) || null;
  }

  function scoresFocusStillVisible() {
    return !!scoresFocusStudent();
  }

  function countedMarkOf(asg, s) {
    if (!s || s.absent) return null;
    if (asgSubmissionOnly(asg)) return { submitted: true, score: null, max: 0, pct: null, submissionOnly: true };
    const hasMc = asgHasMc(asg);
    const hasW = asgHasWritten(asg);
    const pctBase = hasW ? (s.complete ? s.totalMax : (hasMc ? s.mcMax : 0)) : s.mcMax;
    const pctVal = hasW && s.complete ? s.total : (hasMc ? s.mcScore : null);
    if (!(pctBase && pctVal != null)) return { submitted: true, score: null, max: 0, pct: null };
    const score = Number(pctVal);
    const max = Number(pctBase);
    if (!Number.isFinite(score) || !(max > 0)) return { submitted: true, score: null, max: 0, pct: null };
    return { submitted: true, score, max, pct: Math.round(1000 * score / max) / 10 };
  }

  function meanPct(list) {
    const nums = (list || []).filter((n) => n != null && Number.isFinite(Number(n))).map(Number);
    if (!nums.length) return null;
    return Math.round((nums.reduce((p, n) => p + n, 0) / nums.length) * 10) / 10;
  }

  function studentActivityAt(asg, s) {
    if (!asg || !s || s.absent) return "";
    const times = [];
    const push = (iso) => { if (iso) times.push(String(iso)); };
    const mc = countedMcOf(asg, s.stno);
    if (mc) push(mc.at);
    const wr = latestWritten(asg.id, s.stno);
    if (wr) push(wr.at);
    (state.pdfSubmissions || []).forEach((p) => {
      if (p && p.assignmentId === asg.id && String(p.stno) === String(s.stno)) push(p.at);
    });
    (state.files || []).forEach((f) => {
      if (f && f.assignmentId === asg.id && String(f.stno) === String(s.stno)) push(f.at);
    });
    times.sort();
    return times.length ? times[times.length - 1] : "";
  }

  function studentScoreDetailInnerHtml(asg, s) {
    if (!asg || !s) return "";
    if (s.absent) {
      return '<p class="hint">' + t("在官方班名單上，尚未繳交。", "On the official class list, and has not submitted.") + "</p>";
    }
    const hasMc = asgHasMc(asg);
    const lastId = s.id;
    const lockedTry = countedMcLocked(asg, s.stno);
    const allRecs = assignmentFileRecords(asg.id, s.stno);
    const origRecs = markableScriptRecs(asg.id, s.stno);
    const tryFileMap = assignFilesToTryGroups(asg.id, s.stno, s.tries);
    const lastTry = s.tries.length ? s.tries[s.tries.length - 1] : null;
    const countedTry = s.tries.find((tr) => tryMemberIds(tr).indexOf(lastId) >= 0) || lastTry;
    const countedFileRecs = countedTry ? (tryFileMap.get(countedTry.id) || []) : [];
    const countedFileIds = new Set(countedFileRecs.map((r) => r.id));
    const otherOrigRecs = origRecs.filter((r) => !countedFileIds.has(r.id));
    const markRecs = allRecs.filter((r) => r.source === "teacher-mark");
    const returnBtn = studentReturnActionHtml(asg, s.stno);
    const origHtml = '<div class="stu-orig">' +
      (countedFileRecs.length
        ? "<h4>" + t("計分用原件", "Originals for counted try") + "</h4>" +
          fileListHtml(countedFileRecs, { hideStno: true, selectable: true, skipIds: origPickSkip })
        : "") +
      (otherOrigRecs.length
        ? "<h4>" + (countedFileRecs.length
          ? t("其他上載／掃描", "Other uploads / scans")
          : t("上載／掃描原件", "Uploaded / scanned originals")) + "</h4>" +
          fileListHtml(otherOrigRecs, { hideStno: true, selectable: true, skipIds: origPickSkip })
        : "") +
      (origRecs.length
        ? '<p class="hint">' + t("勾選要合併或刪除的原件。預設全選。", "Tick originals to merge or delete. All are ticked by default.") + "</p>" +
          '<div class="stu-mark-actions">' +
            '<button type="button" class="btn primary" data-merge-stno="' + escapeHtml(s.stno) + '">' +
              (countedFileRecs.length
                ? t("合併計分這次的原件並批改", "Merge counted-try originals and mark")
                : t("合併成黑白掃描 PDF 並批改", "Merge to B&W scan PDF and mark")) +
            "</button>" +
            '<button type="button" class="btn btn-del" data-delorig-stno="' + escapeHtml(s.stno) + '">' +
              t("刪除已選原件", "Delete selected originals") +
            "</button>" +
          "</div>"
        : '<p class="hint">' + ((state.pdfSubmissions || []).some((p) => p && p.assignmentId === asg.id && String(p.stno) === String(s.stno))
          ? t("已入帳，但原件未同步到雲端。請在「上載批改」再上載一次同一份 PNG／相片／PDF。", "Filed, but the original did not sync to the cloud. Upload the same PNG / photo / PDF again under Scan & Mark.")
          : t("尚未有已同步的原件。請學生再上載，或在「上載批改」掃描該生作答紙。", "No synced original yet. Ask the student to upload, or scan the script under Scan & Mark.")) + "</p>") +
      (markRecs.length
        ? "<h4>" + t("老師批改檔", "Teacher-marked files") + "</h4>" +
          fileListHtml(markRecs, { hideStno: true, canDelete: true }) +
          '<div class="stu-mark-actions">' +
            '<button type="button" class="btn" data-continuemark="' + escapeHtml(markRecs[markRecs.length - 1].id) + '">' +
              t("開啟並續改最新一份", "Open latest and continue marking") +
            "</button>" +
            returnBtn +
          "</div>"
        : '<div class="stu-mark-actions">' + returnBtn + "</div>") +
      '<div class="stu-mark-actions"><button type="button" class="btn btn-del" data-delwork-stno="' + escapeHtml(s.stno) + '">' +
        t("刪除此生這份功課", "Delete this student’s work") +
      "</button></div>" +
      "</div>";
    const detail = hasMc ? s.tries.map((tr, i) => {
      const g = gradeAnswers(tr.answers, asg.key, mcMarkList(asg));
      const counted = tryMemberIds(tr).indexOf(lastId) >= 0 || (!lastId && i === s.tries.length - 1);
      const tryFiles = tryFileMap.get(tr.id) || [];
      const bundled = (tr._members && tr._members.length > 1)
        ? t(" · " + tr._members.length + " 張讀成一次", " · " + tr._members.length + " photos as one try")
        : "";
      const title = counted
        ? (lockedTry ? t("計分（已選定）", "Counted (picked)") : t("計分（最後一次）", "Counted (last try)"))
        : t("第 ", "#") + (i + 1) + t(" 次", "");
      const actions = [];
      if (s.tries.length > 1 && !counted) {
        actions.push('<button type="button" class="btn primary" data-count-try="' + escapeHtml(tr.id) + '" data-stno="' + escapeHtml(s.stno) + '">' + t("用這次計分", "Count this try") + "</button>");
      }
      if (s.tries.length > 1 && counted && !lockedTry) {
        actions.push('<button type="button" class="btn" data-count-try="' + escapeHtml(tr.id) + '" data-stno="' + escapeHtml(s.stno) + '">' + t("鎖定這次計分", "Lock this try") + "</button>");
      }
      if (counted && lockedTry) {
        actions.push('<button type="button" class="btn" data-count-clear="' + escapeHtml(s.stno) + '">' + t("改回跟最後一次", "Follow last try") + "</button>");
      }
      if (tryFiles.length) {
        actions.push('<button type="button" class="btn" data-merge-try="' + escapeHtml(tr.id) + '" data-stno="' + escapeHtml(s.stno) + '">' + t("用這次原件批改", "Mark these originals") + "</button>");
        actions.push('<button type="button" class="btn" data-reread-try="' + escapeHtml(tr.id) + '" data-stno="' + escapeHtml(s.stno) + '">' + t("重新辨識這次原件", "Re-read this original") + "</button>");
        actions.push('<button type="button" class="btn primary" data-reselect-try="' + escapeHtml(tr.id) + '" data-stno="' + escapeHtml(s.stno) + '">' + t("按原檔重選答案", "Reselect from original") + "</button>");
      }
      return '<div class="try' + (counted ? " on" : "") + '">' +
        '<div class="try-head"><div><b>' + title + "</b> · " +
        escapeHtml(formatAt(tr.at)) + " · " + escapeHtml(sourceLabel(tr.source, tr)) +
        bundled +
        (tr.late ? lateTagHtml() : "") +
        (parseHwCode(tr.hwCode) ? " · " + escapeHtml(hwDisplay(tr.hwCode)) : "") +
        '<span class="score-cell"> · ' + (g.score != null ? fmtMark(g.score) + "/" + fmtMark(g.max) : "—") + "</span>" +
        "</div>" +
        (actions.length ? '<div class="try-actions">' + actions.join("") + "</div>" : "") +
        "</div>" +
        (counted
          ? manualMcEditorHtml(s.stno, tr.id, tr.answers, asg.key, manualMcQuestionCount(asg, tr.answers))
          : studentAnswerGrid(tr.answers, asg.key)) +
        (tryFiles.length ? '<div class="try-files">' + fileListHtml(tryFiles, { hideStno: true }) + "</div>" : "") +
      "</div>";
    }).join("") : "";
    return (hasMc ? (detail || ((s.answers && s.answers.length ? studentAnswerGrid(s.answers, asg.key) : '<p class="hint">' + t("尚未有 MC 答案。", "No MC answers yet.") + "</p>") + manualMcEditorHtml(s.stno, "", s.answers, asg.key, manualMcQuestionCount(asg, s.answers)))) : "") +
      origHtml;
  }

  function scoreToolsHtml() {
    const picked = scoresFocusStudent();
    const shown = picked ? studentPickLabel(picked) : "";
    return '<label class="asg-pick-stu">' + t("查看某一學生", "View one student") +
      '<input id="t-stu-find" type="search" autocomplete="off" placeholder="' +
        escapeHtml(t("學號或姓名", "Class no. or name")) + '" value="' + escapeHtml(shown) + '">' +
      '<div id="t-stu-suggest" class="stu-suggest" hidden></div></label>' +
      '<div class="asg-pick-combine"><span class="asg-pick-new-lab">&nbsp;</span>' +
        '<button type="button" class="btn" id="t-report">' + t("生成成績單", "Report cards") + "</button>" +
        '<button type="button" class="btn" id="t-overview-open">' + t("多份總覽", "Score overview") + "</button>" +
        '<button type="button" class="btn" id="t-combine-open">' + t("整合分數", "Combine scores") + "</button></div>";
  }

  function paintStuSuggest() {
    const input = $("t-stu-find");
    const suggest = $("t-stu-suggest");
    if (!input || !suggest) return;
    const q = String(input.value || "").trim();
    const matches = q ? scoresScopeStudents().filter((s) => studentMatchesQuery(s, q)).slice(0, 12) : [];
    if (!matches.length) {
      suggest.hidden = true;
      suggest.innerHTML = "";
      return;
    }
    suggest.hidden = false;
    suggest.innerHTML = matches.map((s) =>
      '<button type="button" data-pick-stno="' + escapeHtml(s.stno) + '">' + escapeHtml(studentPickLabel(s)) + "</button>"
    ).join("");
  }

  function bindScoreFinder() {
    const input = $("t-stu-find");
    const suggest = $("t-stu-suggest");
    if (input) {
      input.oninput = () => paintStuSuggest();
      input.onfocus = () => paintStuSuggest();
      input.onkeydown = (e) => {
        if (e.key === "Escape") {
          if (suggest) suggest.hidden = true;
          return;
        }
        if (e.key !== "Enter") return;
        e.preventDefault();
        const first = suggest && suggest.querySelector("[data-pick-stno]");
        if (first) pickScoreStudent(first.getAttribute("data-pick-stno"));
      };
      input.onblur = () => setTimeout(() => { if (suggest) suggest.hidden = true; }, 160);
    }
    if (suggest) {
      suggest.onmousedown = (e) => e.preventDefault();
      suggest.onclick = (e) => {
        const btn = e.target.closest("[data-pick-stno]");
        if (!btn) return;
        pickScoreStudent(btn.getAttribute("data-pick-stno"));
      };
    }
    const openBtn = $("t-combine-open");
    if (openBtn) openBtn.onclick = () => openCombineScores();
    const overviewBtn = $("t-overview-open");
    if (overviewBtn) overviewBtn.onclick = () => openOverview();
    const reportBtn = $("t-report");
    if (reportBtn) reportBtn.onclick = () => printScoreReports();
  }

  async function saveDirtyScoreEdits() {
    const box = $("t-scorebox");
    const asgId = box && box.getAttribute("data-asg");
    const asg = asgId ? ((state.assignments || []).find((a) => a && String(a.id) === String(asgId)) || null) : selectedAssignment("t-asg");
    if (!box || !asg || !box.querySelector("input.wscore.is-dirty")) return true;
    const ok = await commitWrittenScores(asg, box, { quiet: false });
    return !!(ok || !box.querySelector("input.wscore.is-dirty"));
  }

  async function pickScoreStudent(stno) {
    const ok = await saveDirtyScoreEdits();
    if (!ok) return;
    const want = String(stno || "").trim();
    if (!want) return;
    combineOpen = false;
    combineShowGrid = false;
    overviewOpen = false;
    scoresFocusStno = want;
    scoresOpenStno = "";
    scoresOpenAsgId = "";
    const input = $("t-stu-find");
    const stu = scoresScopeStudents().find((s) => String(s.stno) === want);
    if (input) input.value = stu ? studentPickLabel(stu) : want;
    const suggest = $("t-stu-suggest");
    if (suggest) suggest.hidden = true;
    if (refillScores) refillScores({ force: true });
  }

  function clearScoreStudent() {
    scoresFocusStno = "";
    scoresOpenStno = "";
    scoresOpenAsgId = "";
    const input = $("t-stu-find");
    if (input) input.value = "";
    const suggest = $("t-stu-suggest");
    if (suggest) suggest.hidden = true;
    if (refillScores) refillScores({ force: true });
  }

  async function openCombineScores() {
    if (combineOpen) {
      combineOpen = false;
      combineShowGrid = false;
      if (refillScores) refillScores({ force: true });
      return;
    }
    const ok = await saveDirtyScoreEdits();
    if (!ok) return;
    overviewOpen = false;
    combineOpen = true;
    combineShowGrid = false;
    ensureCombineSelection(true);
    if (refillScores) refillScores({ force: true });
  }

  async function openOverview() {
    if (overviewOpen) {
      overviewOpen = false;
      if (refillScores) refillScores({ force: true });
      return;
    }
    const ok = await saveDirtyScoreEdits();
    if (!ok) return;
    combineOpen = false;
    combineShowGrid = false;
    scoresFocusStno = "";
    overviewOpen = true;
    ensureOverviewSelection();
    if (refillScores) refillScores({ force: true });
  }

  function ensureCombineSelection(selectAll) {
    const ids = scoresScopeAssignments().map((a) => String(a.id));
    if (selectAll || !combineSelectedIds) {
      combineSelectedIds = new Set(ids);
      return;
    }
    const allowed = new Set(ids);
    const next = new Set();
    combineSelectedIds.forEach((id) => {
      if (allowed.has(String(id))) next.add(String(id));
    });
    combineSelectedIds = next;
  }

  function setCombinePickMode(mode) {
    const list = scoresScopeAssignments();
    if (mode === "H" || mode === "U") {
      combineSelectedIds = new Set(list.filter((a) => asgWorkType(a) === mode).map((a) => String(a.id)));
    } else {
      combineSelectedIds = new Set(list.map((a) => String(a.id)));
    }
  }

  function selectedCombineAssignments() {
    ensureCombineSelection(false);
    return scoresScopeAssignments().filter((a) => combineSelectedIds && combineSelectedIds.has(String(a.id)));
  }

  function combineAsgLabel(asg) {
    const typeLab = asgTypeLabel(asg);
    const title = String((asg && asg.title) || "").trim();
    if (typeLab && title) return typeLab + " · " + title;
    return typeLab || title || String((asg && asg.id) || "");
  }

  function combinePairs(assignments) {
    const out = [];
    const seen = new Set();
    (assignments || []).forEach((asg) => {
      const form = normalizeForm(asg && asg.form);
      const subject = normalizeSubjectId(asg && asg.subject) || "";
      if (!form || !subject) return;
      const key = form + "\0" + subject;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ form, subject });
    });
    return out;
  }

  function combineOfficialStudents(assignments) {
    const rows = [];
    const seen = new Set();
    combinePairs(assignments).forEach((pair) => {
      officialRows().forEach((row) => {
        if (!row || !classListVisible(row)) return;
        if (normalizeForm(row.form) !== pair.form) return;
        if ((normalizeSubjectId(row.subject) || "") !== pair.subject) return;
        const stno = String(row.stno || "").replace(/\.0$/, "").trim();
        if (!stno) return;
        const key = pair.form + "\0" + pair.subject + "\0" + stno;
        if (seen.has(key)) return;
        seen.add(key);
        rows.push({
          stno,
          name: lookupName(stno) || displayStudentName(row) || "",
          form: pair.form,
          subject: pair.subject
        });
      });
    });
    rows.sort((a, b) => {
      const fp = String(a.form).localeCompare(String(b.form));
      if (fp) return fp;
      const sp = String(a.subject).localeCompare(String(b.subject));
      if (sp) return sp;
      return String(a.stno).localeCompare(String(b.stno), undefined, { numeric: true });
    });
    return rows;
  }

  function combinePack(assignments) {
    const rosterByAsg = new Map();
    (assignments || []).forEach((asg) => {
      const map = new Map();
      scoreRoster(asg).forEach((s) => map.set(String(s.stno), s));
      rosterByAsg.set(String(asg.id), map);
    });
    const students = combineOfficialStudents(assignments);
    const gridRows = students.map((stu) => {
      const cells = (assignments || []).map((asg) => {
        const form = normalizeForm(asg.form);
        const subject = normalizeSubjectId(asg.subject) || "";
        if (form !== stu.form || subject !== stu.subject) return null;
        const roster = rosterByAsg.get(String(asg.id));
        return countedMarkOf(asg, roster && roster.get(String(stu.stno)));
      });
      const avg = meanPct(cells.map((cell) => (cell && cell.pct != null ? cell.pct : null)));
      return { stu, cells, avg };
    });
    const colAvgs = (assignments || []).map((_, i) => meanPct(gridRows.map((row) => (row.cells[i] && row.cells[i].pct != null ? row.cells[i].pct : null))));
    const avgOfAvgs = meanPct(gridRows.map((row) => row.avg));
    return { rows: gridRows, colAvgs, avgOfAvgs };
  }

  function combineCellText(mark) {
    if (!mark) return "";
    if (mark.submissionOnly) return t("已交", "Submitted");
    if (mark.pct == null || mark.score == null) return "—";
    return fmtMark(mark.score) + "/" + fmtMark(mark.max) + t("（" + mark.pct + "%）", " (" + mark.pct + "%)");
  }

  function combinePctText(pct) {
    return pct == null ? "" : (pct + "%");
  }

  function combineTableHtml(pack, assignments, opts) {
    const multi = combinePairs(assignments).length > 1;
    const head = '<tr>' +
      '<th class="left">' + t("學號", "No.") + "</th>" +
      '<th class="left">' + t("姓名", "Name") + "</th>" +
      (multi ? '<th class="left">' + t("年級", "Form") + "</th><th class=\"left\">" + t("科目", "Subject") + "</th>" : "") +
      (assignments || []).map((asg) => '<th title="' + escapeHtml(combineAsgLabel(asg)) + '">' + escapeHtml(asgTypeLabel(asg) || combineAsgLabel(asg)) + "</th>").join("") +
      "<th>" + t("平均%", "Avg %") + "</th></tr>";
    const body = (pack.rows || []).map((row) => {
      const cells = row.cells.map((cell) => "<td>" + escapeHtml(combineCellText(cell)) + "</td>").join("");
      return '<tr data-stno="' + escapeHtml(row.stu.stno) + '">' +
        '<td class="left">' + escapeHtml(row.stu.stno) + "</td>" +
        '<td class="left">' + escapeHtml(row.stu.name || "") + "</td>" +
        (multi ? '<td class="left">' + escapeHtml(formLabel(row.stu.form)) + "</td><td class=\"left\">" + escapeHtml(subjectLabel(row.stu.subject)) + "</td>" : "") +
        cells +
        "<td>" + escapeHtml(combinePctText(row.avg)) + "</td></tr>";
    }).join("");
    const footCells = (pack.colAvgs || []).map((pct) => "<td>" + escapeHtml(combinePctText(pct)) + "</td>").join("");
    const foot = "<tr>" +
      '<td class="left" colspan="' + (multi ? 4 : 2) + '">' + t("平均", "Average") + "</td>" +
      footCells +
      "<td>" + escapeHtml(combinePctText(pack.avgOfAvgs)) + "</td></tr>";
    const table = '<table class="' + ((opts && opts.print) ? "" : "data combine-grid") + '"><thead>' + head + "</thead><tbody>" +
      (body || '<tr><td class="left" colspan="' + (2 + (multi ? 2 : 0) + (assignments || []).length + 1) + '">' +
        t("這個年級和科目未有官方班名單。", "No official class list for this form and subject.") + "</td></tr>") +
      "</tbody><tfoot>" + foot + "</tfoot></table>";
    return table;
  }

  function combineCsvText(pack, assignments) {
    const multi = combinePairs(assignments).length > 1;
    const head = ["stno", "name"];
    if (multi) head.push("form", "subject");
    (assignments || []).forEach((asg) => {
      const lab = combineAsgLabel(asg);
      head.push(lab + " score", lab + " max", lab + " pct");
    });
    head.push("average_pct");
    const lines = [head.map(csvCell).join(",")];
    (pack.rows || []).forEach((row) => {
      const cells = [csvCell(row.stu.stno), csvCell(row.stu.name || "")];
      if (multi) cells.push(csvCell(formLabel(row.stu.form)), csvCell(subjectLabel(row.stu.subject)));
      row.cells.forEach((cell) => {
        if (!cell || cell.pct == null || cell.score == null) cells.push("", "", "");
        else cells.push(cell.score, cell.max, cell.pct);
      });
      cells.push(row.avg == null ? "" : row.avg);
      lines.push(cells.join(","));
    });
    const foot = [csvCell("average"), ""];
    if (multi) foot.push("", "");
    (pack.colAvgs || []).forEach((pct) => foot.push("", "", pct == null ? "" : pct));
    foot.push(pack.avgOfAvgs == null ? "" : pack.avgOfAvgs);
    lines.push(foot.join(","));
    return lines.join("\n");
  }

  function downloadCombineCsv(pack, assignments) {
    const blob = new Blob(["\uFEFF" + combineCsvText(pack, assignments)], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, "combined-scores.csv");
  }

  function printCombinePack(pack, assignments) {
    const bits = [];
    const pairs = combinePairs(assignments);
    if (pairs.length) {
      bits.push(pairs.map((pair) => formLabel(pair.form) + " · " + subjectLabel(pair.subject)).join(" / "));
    }
    bits.push((assignments || []).map((asg) => asgTypeLabel(asg) || asg.title || "").filter(Boolean).join(" · "));
    const root = $("print-root");
    if (!root) return;
    root.innerHTML = '<div class="combine-sheet"><h2>' + t("整合分數", "Combined scores") + "</h2><p>" +
      escapeHtml(bits.filter(Boolean).join(" — ")) + "</p>" +
      combineTableHtml(pack, assignments, { print: true }) + "</div>";
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
      root.innerHTML = "";
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function reportListRow(stno) {
    const want = String(stno || "").replace(/\.0$/, "");
    return (state.classLists || []).find((row) => row && String(row.stno || "").replace(/\.0$/, "") === want) || null;
  }

  function reportIdentity(stu) {
    const listed = reportListRow(stu && stu.stno);
    const real = String((listed && listed.realName) || (stu && stu.realName) || "").trim();
    const nick = String((listed && listed.name) || (stu && stu.name) || "").trim();
    const shown = real || lookupName(stu && stu.stno) || nick || "—";
    return {
      stno: String((stu && stu.stno) || ""),
      classKey: classKeyOf(stu && stu.stno) || "—",
      real: shown,
      nick: nick && nick !== shown ? nick : ""
    };
  }

  function reportSchemeMcMax(asg) {
    if (!asgHasMc(asg)) return 0;
    return mcMarkList(asg).reduce((sum, mark) => sum + mark, 0);
  }

  function reportMcScored(row) {
    return !!(row && row.mcScore != null && row.mcScore !== "" && Number.isFinite(Number(row.mcScore)));
  }

  function reportWrittenScored(row) {
    return !!(row && row.wScore != null && row.wScore !== "" && Number.isFinite(Number(row.wScore)));
  }

  function reportWrittenHandedIn(asg, row) {
    if (!asg || !row || !asgHasWritten(asg)) return false;
    if (reportWrittenScored(row)) return true;
    const stno = String(row.stno);
    if ((state.writtenScores || []).some((s) => s && s.assignmentId === asg.id && String(s.stno) === stno)) return true;
    return (state.pdfSubmissions || []).some((s) => s && s.assignmentId === asg.id && String(s.stno) === stno);
  }

  function reportDeltaText(delta) {
    if (delta == null || !Number.isFinite(Number(delta))) return "—";
    const n = Math.round(Number(delta) * 10) / 10;
    if (n > 0) return "+" + n + "%";
    if (n < 0) return "−" + Math.abs(n) + "%";
    return "0%";
  }

  function reportRowsFor(stu, assignments) {
    const want = String(stu && stu.stno || "");
    let prev = null;
    const missing = [];
    const items = (assignments || []).map((asg) => {
      const row = scoreRoster(asg).find((s) => String(s.stno) === want) || null;
      const absent = !row || row.absent;
      const hasMc = asgHasMc(asg);
      const hasW = asgHasWritten(asg);
      const name = combineAsgLabel(asg);
      let scoreText = t("未交", "Not submitted");
      let pct = null;
      if (asgSubmissionOnly(asg)) {
        if (absent) missing.push(name);
        else scoreText = t("已交", "Submitted");
        return { asg, name, scoreText, pct: null, delta: null };
      }
      if (absent) {
        missing.push(name);
      } else if (hasMc && hasW) {
        const mcOk = reportMcScored(row);
        const wrOk = reportWrittenScored(row);
        const mcIn = mcOk || !!(row.id || (row.tries && row.tries.length));
        const wrIn = reportWrittenHandedIn(asg, row);
        const mcMax = row.mcMax || reportSchemeMcMax(asg);
        const wMax = row.wMax || writtenMaxOf(asg);
        const mcBit = mcOk
          ? ("MC " + fmtMark(row.mcScore) + "/" + fmtMark(mcMax))
          : (mcIn ? t("MC 未登分", "MC not scored") : t("MC 未交", "MC not submitted"));
        const wrBit = wrOk
          ? (t("長題 ", "Written ") + fmtMark(row.wScore) + "/" + fmtMark(wMax))
          : (wrIn ? t("長題未登分", "Written not scored") : t("長題未交", "Written not submitted"));
        if (mcOk && wrOk) {
          const mark = countedMarkOf(asg, row);
          pct = mark && mark.pct != null ? mark.pct : null;
          scoreText = pct == null ? (mcBit + t("，", ", ") + wrBit) : (fmtMark(mark.score) + " / " + fmtMark(mark.max));
        } else {
          scoreText = mcBit + t("，", ", ") + wrBit;
          if (!mcIn) missing.push(name + t("（MC）", " (MC)"));
          if (!wrIn) missing.push(name + t("（長題）", " (written)"));
        }
      } else {
        const mark = countedMarkOf(asg, row);
        pct = mark && mark.pct != null ? mark.pct : null;
        scoreText = pct == null
          ? t("已交，未有分", "Submitted, no score")
          : (fmtMark(mark.score) + " / " + fmtMark(mark.max));
      }
      const delta = pct != null && prev != null ? Math.round((pct - prev) * 10) / 10 : null;
      if (pct != null) prev = pct;
      return { asg, name, scoreText, pct, delta };
    });
    const avg = overviewTypeAvgs(items.map((item) => ({ pct: item.pct })), assignments);
    return { items, avg, missing };
  }

  function reportCardHtml(stu, assignments, when, packIn) {
    const idn = reportIdentity(stu);
    const pack = packIn || reportRowsFor(stu, assignments);
    const form = stu.form
      ? formLabel(stu.form)
      : formLabel(teacherAsgForm || formOfStno(idn.stno));
    const subject = stu.subjectText
      ? stu.subjectText
      : (stu.subject
        ? subjectLabel(stu.subject)
        : (teacherAsgSubject ? subjectLabel(teacherAsgSubject) : ""));
    const field = (label, value) => "<div><dt>" + escapeHtml(label) + "</dt><dd>" + escapeHtml(value || "—") + "</dd></div>";
    const rows = pack.items.map((item, index) => {
      return "<tr>" +
        "<td class=\"num\">" + (index + 1) + "</td>" +
        "<td class=\"left\">" + escapeHtml(item.name || combineAsgLabel(item.asg)) + "</td>" +
        "<td>" + escapeHtml(item.scoreText) + "</td>" +
        "<td>" + (item.pct == null ? "—" : escapeHtml(item.pct + "%")) + "</td>" +
        "<td>" + escapeHtml(reportDeltaText(item.delta)) + "</td>" +
        "</tr>";
    }).join("");
    const sums = [];
    if (overviewShowsType({ assignments }, "H")) sums.push([t("功課平均", "Homework average"), pack.avg.H]);
    if (overviewShowsType({ assignments }, "U")) sums.push([t("統測平均", "Test average"), pack.avg.U]);
    if (overviewShowsType({ assignments }, "C")) sums.push([t("堂課平均", "Classwork average"), pack.avg.C]);
    sums.push([t("全部平均", "Overall average"), pack.avg.all]);
    const sumHtml = sums.map(([lab, pct]) => "<div><span>" + escapeHtml(lab) + "</span><b>" + escapeHtml(pct == null ? "—" : pct + "%") + "</b></div>").join("");
    const missHtml = '<section class="report-miss"><b>' + t("缺交", "Missing") + "</b>" +
      (pack.missing.length
        ? "<ul>" + pack.missing.map((lab) => "<li>" + escapeHtml(lab) + "</li>").join("") + "</ul>"
        : "<p>" + t("沒有缺交。", "Nothing missing.") + "</p>") +
      "</section>";
    return '<article class="report-card">' +
      '<header class="report-head">' +
        '<p class="report-school">' + escapeHtml((state && state.schoolName) || "HTMS") + "</p>" +
        "<h1>" + t("成績單", "Academic Summary") + "</h1>" +
        '<p class="report-sub">' + escapeHtml([form, subject].filter(Boolean).join(" · ")) + "</p>" +
      "</header>" +
      '<dl class="report-id">' +
        field(t("學號", "Class no."), idn.stno) +
        field(t("班別", "Class"), idn.classKey) +
        field(t("姓名", "Name"), idn.real) +
        (idn.nick ? field(t("暱稱", "Nickname"), idn.nick) : "") +
        field(t("列印日期", "Printed"), when) +
      "</dl>" +
      "<table><thead><tr>" +
        "<th>#</th><th class=\"left\">" + t("作業", "Assignment") + "</th><th>" + t("分數", "Score") +
        "</th><th>" + t("百分比", "Percent") + "</th><th>" + t("與上次", "Change") + "</th>" +
      "</tr></thead><tbody>" +
        (rows || '<tr><td colspan="5">' + t("未有作業。", "No assignments.") + "</td></tr>") +
      "</tbody></table>" +
      '<section class="report-sum">' + sumHtml + "</section>" +
      missHtml +
      '<p class="report-note">' + (pack.note || t(
        "同時有 MC 和長題的作業，要兩邊都有分才計百分比；只交一邊時，分數欄寫出已有的一邊，缺交列出未交的一邊。平均只計已有百分比的作業，不把原始分數加總。與上次是百分比的相差。",
        "A paper with both MC and written gets a percent only when both parts are scored. If only one part is in, the score shows that part and Missing names the other. Averages use only assignments that already have a percent, without adding raw marks. Change is the difference in percent."
      )) + "</p>" +
      '<footer class="report-sign"><span>' + t("科任老師", "Teacher") + "</span><i></i><span>" + t("日期", "Date") + "</span><i></i></footer>" +
      "</article>";
  }

  function printScoreReports() {
    const focused = scoresFocusStno ? scoresFocusStudent() : null;
    const assignments = focused ? focusCompareAssignments() : focusScopeAssignments();
    const students = focused ? [focused] : combineOfficialStudents(assignments);
    if (!assignments.length || !students.length) {
      status(t("這個年級和科目未有可列印的學生或作業。", "No students or assignments to print for this form and subject."), true);
      return;
    }
    const root = $("print-root");
    if (!root) return;
    const when = formatAt(new Date().toISOString());
    root.innerHTML = students.map((stu) => reportCardHtml(stu, assignments, when)).join("");
    document.body.classList.add("printing");
    const done = () => {
      document.body.classList.remove("printing");
      window.removeEventListener("afterprint", done);
      root.innerHTML = "";
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
  }

  function classKeyOf(stno) {
    const p = parseStno(stno);
    if (!p) return "";
    return String(p.grade || "") + (p.classLetter || "");
  }

  function ensureOverviewSelection() {
    const ids = scoresScopeAssignments().map((a) => String(a.id));
    const key = ids.join(",");
    if (!overviewSelectedIds || key !== overviewScopeSeen) {
      overviewScopeSeen = key;
      overviewSelectedIds = new Set(ids);
      return;
    }
    const allowed = new Set(ids);
    const next = new Set();
    overviewSelectedIds.forEach((id) => {
      if (allowed.has(String(id))) next.add(String(id));
    });
    overviewSelectedIds = next;
  }

  function selectedOverviewAssignments() {
    ensureOverviewSelection();
    return scoresScopeAssignments().filter((a) => overviewSelectedIds && overviewSelectedIds.has(String(a.id)));
  }

  function overviewScopeStudents() {
    const keys = [];
    const rows = combineOfficialStudents(scoresScopeAssignments());
    rows.forEach((stu) => {
      const key = classKeyOf(stu.stno);
      if (key && keys.indexOf(key) < 0) keys.push(key);
    });
    keys.sort();
    if (overviewClasses && overviewClasses.size) {
      const next = new Set([...overviewClasses].filter((key) => keys.indexOf(key) >= 0));
      if (!next.size) overviewClasses = null;
      else if (next.size === keys.length) overviewClasses = null;
      else overviewClasses = next;
    }
    return { keys, rows };
  }

  function overviewStudents() {
    const scope = overviewScopeStudents();
    const q = String(overviewQuery || "").trim();
    const classes = overviewClasses;
    const rows = scope.rows.filter((stu) => {
      const key = classKeyOf(stu.stno);
      if (classes && !classes.has(key)) return false;
      if (q && !studentMatchesQuery(stu, q)) return false;
      return true;
    });
    return { keys: scope.keys, rows };
  }

  function overviewTypeAvgs(cells, assignments) {
    const bucket = { H: [], U: [], C: [], all: [] };
    (assignments || []).forEach((asg, i) => {
      const cell = cells[i];
      const pct = cell && cell.pct != null ? cell.pct : null;
      if (pct == null) return;
      bucket.all.push(pct);
      const kind = asgWorkType(asg);
      if (bucket[kind]) bucket[kind].push(pct);
    });
    return {
      H: meanPct(bucket.H),
      U: meanPct(bucket.U),
      C: meanPct(bucket.C),
      all: meanPct(bucket.all)
    };
  }

  function overviewMissingCount(cells, assignments, stu) {
    let n = 0;
    (assignments || []).forEach((asg, i) => {
      const form = normalizeForm(asg.form);
      const subject = normalizeSubjectId(asg.subject) || "";
      if (form !== stu.form || subject !== stu.subject) return;
      if (!cells[i]) n += 1;
    });
    return n;
  }

  function overviewCorrectedCount(assignments, stu) {
    let n = 0;
    (assignments || []).forEach((asg) => {
      const form = normalizeForm(asg.form);
      const subject = normalizeSubjectId(asg.subject) || "";
      if (form !== stu.form || subject !== stu.subject) return;
      if (studentCorrected(asg, stu.stno)) n += 1;
    });
    return n;
  }

  function overviewRanks(rows) {
    const order = rows.map((row, i) => ({ i, pct: row.avg.all }));
    order.sort((a, b) => {
      if (a.pct == null && b.pct == null) return 0;
      if (a.pct == null) return 1;
      if (b.pct == null) return -1;
      return b.pct - a.pct;
    });
    const ranks = [];
    let lastPct = null;
    let lastRank = 0;
    order.forEach((item, pos) => {
      if (item.pct == null) {
        ranks[item.i] = null;
        return;
      }
      if (lastPct == null || item.pct !== lastPct) lastRank = pos + 1;
      lastPct = item.pct;
      ranks[item.i] = lastRank;
    });
    return ranks;
  }

  function overviewPack(assignments) {
    const rosterByAsg = new Map();
    (assignments || []).forEach((asg) => {
      const map = new Map();
      scoreRoster(asg).forEach((s) => map.set(String(s.stno), s));
      rosterByAsg.set(String(asg.id), map);
    });
    const scoped = overviewStudents();
    const students = scoped.rows;
    const rows = students.map((stu) => {
      const cells = (assignments || []).map((asg) => {
        const form = normalizeForm(asg.form);
        const subject = normalizeSubjectId(asg.subject) || "";
        if (form !== stu.form || subject !== stu.subject) return null;
        const roster = rosterByAsg.get(String(asg.id));
        return countedMarkOf(asg, roster && roster.get(String(stu.stno)));
      });
      const avg = overviewTypeAvgs(cells, assignments);
      return {
        stu,
        classKey: classKeyOf(stu.stno),
        cells,
        avg,
        missing: overviewMissingCount(cells, assignments, stu),
        corrected: overviewCorrectedCount(assignments, stu)
      };
    });
    const ranks = overviewRanks(rows);
    rows.forEach((row, i) => { row.rank = ranks[i]; });
    const colAvgs = (assignments || []).map((_, i) => meanPct(rows.map((row) => (row.cells[i] && row.cells[i].pct != null ? row.cells[i].pct : null))));
    return { rows, colAvgs, classKeys: scoped.keys, assignments: assignments || [] };
  }

  function overviewShowsType(pack, kind) {
    return (pack.assignments || []).some((asg) => asgWorkType(asg) === kind);
  }

  function overviewTailHeads(pack) {
    const heads = [];
    if (overviewShowsType(pack, "H")) heads.push(t("功課%", "HW %"));
    if (overviewShowsType(pack, "U")) heads.push(t("統測%", "UT %"));
    if (overviewShowsType(pack, "C")) heads.push(t("堂課%", "CW %"));
    heads.push(t("全部%", "All %"));
    heads.push(t("名次", "Rank"));
    heads.push(t("缺交", "Missing"));
    return heads;
  }

  function overviewTailCells(row, pack) {
    const bits = [];
    if (overviewShowsType(pack, "H")) bits.push(row.avg.H);
    if (overviewShowsType(pack, "U")) bits.push(row.avg.U);
    if (overviewShowsType(pack, "C")) bits.push(row.avg.C);
    bits.push(row.avg.all);
    return bits;
  }

  function overviewRowSubmitted(row) {
    return (row.cells || []).some((cell) => cell && cell.submitted);
  }

  function overviewMissingLabels(row, pack) {
    const labels = [];
    (pack.assignments || []).forEach((asg, i) => {
      const form = normalizeForm(asg.form);
      const subject = normalizeSubjectId(asg.subject) || "";
      if (form !== row.stu.form || subject !== row.stu.subject) return;
      if (!row.cells[i]) labels.push(asgTypeLabel(asg) || combineAsgLabel(asg));
    });
    return labels;
  }

  function overviewApplyView(pack) {
    let rows = pack.rows || [];
    if (scoresSubmittedOnly) rows = rows.filter(overviewRowSubmitted);
    if (scoresMissingOnly) rows = rows.filter((row) => row.missing > 0);
    if (rows === (pack.rows || [])) return pack;
    const assignments = pack.assignments || [];
    const colAvgs = assignments.map((_, i) => meanPct(rows.map((row) => (row.cells[i] && row.cells[i].pct != null ? row.cells[i].pct : null))));
    return Object.assign({}, pack, { rows, colAvgs });
  }

  function overviewTableHtml(pack) {
    const assignments = pack.assignments || [];
    const tails = overviewTailHeads(pack);
    const head = "<tr>" +
      '<th class="left">' + t("學號", "No.") + "</th>" +
      '<th class="left">' + t("班別", "Class") + "</th>" +
      '<th class="left">' + t("姓名", "Name") + "</th>" +
      assignments.map((asg) => '<th class="score-cell" title="' + escapeHtml(combineAsgLabel(asg)) + '">' + escapeHtml(asgTypeLabel(asg) || combineAsgLabel(asg)) + "</th>").join("") +
      tails.map((lab, i) => '<th' + (i < tails.length - 1 ? ' class="score-cell"' : "") + ">" + escapeHtml(lab) + "</th>").join("") +
      '<th class="left">' + t("未交作業", "Missing work") + "</th>" +
      "</tr>";
    const body = (pack.rows || []).map((row) => {
      const marks = row.cells.map((cell) => '<td class="score-cell">' + escapeHtml(combineCellText(cell)) + "</td>").join("");
      const missingWork = overviewMissingLabels(row, pack).join(t("、", ", "));
      const tailsHtml = overviewTailCells(row, pack).map((pct) => '<td class="score-cell">' + escapeHtml(combinePctText(pct)) + "</td>").join("") +
        '<td class="score-cell">' + (row.rank == null ? "" : String(row.rank)) + "</td>" +
        "<td>" + String(row.missing) + "</td>" +
        '<td class="left">' + escapeHtml(missingWork) + "</td>";
      return "<tr>" +
        '<td class="left">' + escapeHtml(row.stu.stno) + "</td>" +
        '<td class="left">' + escapeHtml(row.classKey) + "</td>" +
        '<td class="left">' + escapeHtml(row.stu.name || "") + "</td>" +
        marks + tailsHtml + "</tr>";
    }).join("");
    const cols = 4 + assignments.length + tails.length;
    return '<table class="data combine-grid"><thead>' + head + "</thead><tbody>" +
      (body || '<tr><td class="left" colspan="' + cols + '">' + t("沒有符合的學生。", "No students match.") + "</td></tr>") +
      "</tbody></table>";
  }

  function overviewBandLabel(kind) {
    const b = facilityBands;
    if (kind === "high") return t(b.greenAt + "% 或以上", b.greenAt + "% or above");
    if (kind === "mid") return t(b.orangeAt + "% 至 " + (b.greenAt - 1) + "%", b.orangeAt + "% to " + (b.greenAt - 1) + "%");
    if (kind === "low") return t("低於 " + b.orangeAt + "%", "Below " + b.orangeAt + "%");
    return t("未有分", "No score");
  }

  function overviewBandOf(pct) {
    if (pct == null) return "none";
    if (pct >= facilityBands.greenAt) return "high";
    if (pct >= facilityBands.orangeAt) return "mid";
    return "low";
  }

  function overviewAnalysisAoa(pack) {
    const rows = pack.rows || [];
    const aoa = [];
    const byClass = new Map();
    rows.forEach((row) => {
      const key = row.classKey || "—";
      if (!byClass.has(key)) byClass.set(key, []);
      byClass.get(key).push(row.avg.all);
    });
    aoa.push([t("班別", "Class"), t("人數", "Students"), t("全部平均%", "Overall avg %")]);
    [...byClass.keys()].sort().forEach((key) => {
      const list = byClass.get(key);
      aoa.push([key, list.length, meanPct(list)]);
    });
    aoa.push([]);
    aoa.push([t("類型", "Type"), t("平均%", "Avg %")]);
    [["H", t("功課", "Homework")], ["U", t("統測", "Uniform test")], ["C", t("堂課", "Classwork")]].forEach(([kind, lab]) => {
      if (!overviewShowsType(pack, kind)) return;
      const pcts = [];
      (pack.assignments || []).forEach((asg, i) => {
        if (asgWorkType(asg) !== kind) return;
        if (pack.colAvgs[i] != null) pcts.push(pack.colAvgs[i]);
      });
      aoa.push([lab, meanPct(pcts)]);
    });
    aoa.push([t("全部", "All"), meanPct(rows.map((row) => row.avg.all))]);
    aoa.push([]);
    aoa.push([t("分數帶（按全部平均%）", "Bands (overall average %)"), t("人數", "Students")]);
    ["high", "mid", "low", "none"].forEach((kind) => {
      aoa.push([overviewBandLabel(kind), rows.filter((row) => overviewBandOf(row.avg.all) === kind).length]);
    });
    aoa.push([]);
    aoa.push([t("作業（平均由低至高）", "Assignments (lowest average first)"), t("平均%", "Avg %")]);
    (pack.assignments || []).map((asg, i) => ({ asg, pct: pack.colAvgs[i] })).sort((a, b) => {
      if (a.pct == null && b.pct == null) return 0;
      if (a.pct == null) return 1;
      if (b.pct == null) return -1;
      return a.pct - b.pct;
    }).forEach((item) => {
      aoa.push([combineAsgLabel(item.asg), item.pct == null ? "" : item.pct]);
    });
    aoa.push([]);
    aoa.push([t("缺交兩次或以上", "Missing two or more"), "", "", ""]);
    aoa.push([t("學號", "No."), t("班別", "Class"), t("姓名", "Name"), t("缺交", "Missing")]);
    rows.filter((row) => row.missing >= 2).forEach((row) => {
      aoa.push([row.stu.stno, row.classKey, row.stu.name || "", row.missing]);
    });
    return aoa;
  }

  function overviewScoreAoa(pack) {
    const assignments = pack.assignments || [];
    const head = [t("學號", "No."), t("班別", "Class"), t("姓名", "Name")];
    assignments.forEach((asg) => {
      const lab = combineAsgLabel(asg);
      head.push(lab + " " + t("分數", "score"), lab + " " + t("滿分", "max"), lab + " %");
    });
    if (overviewShowsType(pack, "H")) head.push(t("功課%", "HW %"));
    if (overviewShowsType(pack, "U")) head.push(t("統測%", "UT %"));
    if (overviewShowsType(pack, "C")) head.push(t("堂課%", "CW %"));
    head.push(t("全部%", "All %"), t("名次", "Rank"), t("缺交", "Missing"), t("未交作業", "Missing work"), t("已改正份數", "Corrected count"));
    const aoa = [head];
    (pack.rows || []).forEach((row) => {
      const line = [row.stu.stno, row.classKey, row.stu.name || ""];
      row.cells.forEach((cell) => {
        if (!cell || cell.pct == null || cell.score == null) line.push("", "", "");
        else line.push(cell.score, cell.max, cell.pct);
      });
      if (overviewShowsType(pack, "H")) line.push(row.avg.H == null ? "" : row.avg.H);
      if (overviewShowsType(pack, "U")) line.push(row.avg.U == null ? "" : row.avg.U);
      if (overviewShowsType(pack, "C")) line.push(row.avg.C == null ? "" : row.avg.C);
      line.push(row.avg.all == null ? "" : row.avg.all, row.rank == null ? "" : row.rank, row.missing, overviewMissingLabels(row, pack).join(t("、", ", ")), row.corrected);
      aoa.push(line);
    });
    return aoa;
  }

  function overviewItemAoa(pack) {
    const assignments = pack.assignments || [];
    const only = assignments.length === 1 ? assignments[0] : null;
    if (!only || !asgHasMc(only)) {
      return [[t(
        "只勾選一份有 MC 的作業時，這裡才列出各題答對率。",
        "Tick exactly one assignment that has MCQs to list item facility here."
      )]];
    }
    const stnos = new Set((pack.rows || []).map((row) => String(row.stu.stno)));
    const attempts = countedMcRows(only).filter((s) => stnos.has(String(s.stno)));
    const key = only.key || [];
    const n = Math.max(0, Math.round(Number(only.n) || key.length || 0));
    const aoa = [[
      t("題號", "Question"),
      t("標準答案", "Key"),
      t("答對率", "Facility"),
      t("人數", "Students"),
      t("低於 ", "Below ") + facilityBands.orangeAt + "%"
    ]];
    for (let q = 0; q < n; q++) {
      const k = key[q] || "";
      let correct = 0;
      attempts.forEach((s) => {
        const a = s.answers && s.answers[q];
        if (k && k !== "-" && a === k) correct += 1;
      });
      const total = attempts.length;
      const pct = total ? Math.round(1000 * correct / total) / 10 : 0;
      aoa.push([q + 1, k, pct, total, pct < facilityBands.orangeAt ? t("是", "Yes") : ""]);
    }
    return aoa;
  }

  async function downloadOverviewXlsx(pack) {
    const xlsx = await loadSheetJs();
    if (!xlsx) {
      status(t("未能載入 Excel。請檢查網絡後再試。", "Could not load Excel. Check the network and try again."), true);
      return;
    }
    const wb = xlsx.utils.book_new();
    const names = lang === "en"
      ? ["Totals", "Analysis", "Items"]
      : ["總分", "分析", "各題"];
    xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(overviewScoreAoa(pack)), names[0]);
    xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(overviewAnalysisAoa(pack)), names[1]);
    xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(overviewItemAoa(pack)), names[2]);
    xlsx.writeFile(wb, "scores-overview.xlsx");
  }

  function paintOverview(box) {
    box.classList.toggle("scores-hidden", !scoresVisible);
    box.removeAttribute("data-asg");
    ensureOverviewSelection();
    const scope = scoresScopeAssignments();
    const chosen = selectedOverviewAssignments();
    const pack = overviewApplyView(overviewPack(chosen));
    const classes = pack.classKeys || [];
    const active = document.activeElement;
    const restoreQuery = active && active.id === "t-overview-q";
    const caret = restoreQuery ? active.selectionStart : null;
    box.innerHTML =
      '<div class="combine-box">' +
        '<div class="score-focus-bar"><h3>' + t("多份總覽", "Score overview") + "</h3>" +
          '<button type="button" class="btn" id="t-overview-close">' + t("返回成績表", "Back to scores") + "</button></div>" +
        '<p class="hint">' + t(
          "用目前的年級、科目和類型。班別由學號抽出，可多選。學生欄留空就是這些班的全部。改勾選會即時更新。每格是成績表同一計分，空白是未交。功課%、統測%和全部%是已有百分比的平均，不把原始分數加總。只顯示已交會收起完全未交的學生。只顯示有未交會留下缺了作業的學生，並寫出缺了哪幾份。取消顯示分數後，畫面上只留名單、缺交和未交作業。",
          "Uses the current form, subject and type. Class comes from the class number and can be multi-selected. Leave the student box empty for everyone in those classes. Changes update immediately. Each cell is the same counted score as the results table. A blank is not submitted. Homework, test and overall percents average the percents already shown, without adding raw marks. Submitted only hides students who handed in nothing. Missing work keeps students who still owe an assignment and names those assignments. Turning off Show scores leaves the names, missing counts and missing-work list on screen."
        ) + "</p>" +
        '<div class="overview-classes">' +
          classes.map((key) => {
            const on = !overviewClasses || overviewClasses.has(key);
            return '<label class="chk"><input type="checkbox" class="overview-class" value="' + escapeHtml(key) + '"' +
              (on ? " checked" : "") + "> " + escapeHtml(key) + "</label>";
          }).join("") +
        "</div>" +
        '<label>' + t("學生", "Student") +
          '<input id="t-overview-q" type="search" autocomplete="off" placeholder="' +
            escapeHtml(t("學號或姓名，留空為全部", "Class no. or name, empty for all")) + '" value="' +
            escapeHtml(overviewQuery) + '"></label>' +
        (scope.length
          ? '<div class="combine-list">' + scope.map((asg) =>
              '<label class="chk"><input type="checkbox" class="overview-asg" value="' + escapeHtml(asg.id) + '"' +
                (overviewSelectedIds && overviewSelectedIds.has(String(asg.id)) ? " checked" : "") + "> " +
                escapeHtml(combineAsgLabel(asg)) + "</label>"
            ).join("") + "</div>"
          : '<p class="hint">' + t("這個年級和科目未有作業。", "No assignments for this form and subject.") + "</p>") +
        '<div class="overview-view">' +
          '<label class="chk"><input type="checkbox" id="t-overview-sub"' + (scoresSubmittedOnly ? " checked" : "") + "> " +
            t("只顯示已交", "Submitted only") + "</label>" +
          '<label class="chk"><input type="checkbox" id="t-overview-miss"' + (scoresMissingOnly ? " checked" : "") + "> " +
            t("只顯示有未交", "Missing work only") + "</label>" +
          '<label class="chk"><input type="checkbox" id="t-overview-vis"' + (scoresVisible ? " checked" : "") + "> " +
            t("顯示分數", "Show scores") + "</label>" +
        "</div>" +
        '<div class="actions"><button type="button" class="btn primary" id="t-overview-xlsx">' +
          t("下載 Excel 總分及分析", "Download Excel totals and analysis") + "</button></div>" +
        '<div class="table-wrap">' + overviewTableHtml(pack) + "</div>" +
      "</div>";
    const closeBtn = $("t-overview-close");
    if (closeBtn) closeBtn.onclick = () => {
      overviewOpen = false;
      if (refillScores) refillScores({ force: true });
    };
    box.querySelectorAll(".overview-class").forEach((inp) => {
      inp.onchange = () => {
        const keys = classes;
        const next = new Set(overviewClasses ? [...overviewClasses] : keys);
        const key = String(inp.value || "");
        if (inp.checked) next.add(key);
        else next.delete(key);
        overviewClasses = next.size === keys.length ? null : next;
        paintOverview(box);
      };
    });
    const query = $("t-overview-q");
    if (query) {
      query.oninput = () => {
        overviewQuery = query.value;
        paintOverview(box);
      };
      if (restoreQuery) {
        query.focus();
        const pos = caret == null ? query.value.length : caret;
        try { query.setSelectionRange(pos, pos); } catch {}
      }
    }
    box.querySelectorAll(".overview-asg").forEach((inp) => {
      inp.onchange = () => {
        if (!overviewSelectedIds) overviewSelectedIds = new Set();
        const id = String(inp.value || "");
        if (inp.checked) overviewSelectedIds.add(id);
        else overviewSelectedIds.delete(id);
        paintOverview(box);
      };
    });
    const submitted = $("t-overview-sub");
    if (submitted) submitted.onchange = () => {
      scoresSubmittedOnly = !!submitted.checked;
      paintOverview(box);
    };
    const missingOnly = $("t-overview-miss");
    if (missingOnly) missingOnly.onchange = () => {
      scoresMissingOnly = !!missingOnly.checked;
      paintOverview(box);
    };
    const vis = $("t-overview-vis");
    if (vis) vis.onchange = () => {
      scoresVisible = !!vis.checked;
      box.classList.toggle("scores-hidden", !scoresVisible);
    };
    const xlsxBtn = $("t-overview-xlsx");
    if (xlsxBtn) xlsxBtn.onclick = () => downloadOverviewXlsx(overviewApplyView(overviewPack(selectedOverviewAssignments())));
  }

  function paintCombineScores(box) {
    box.classList.remove("scores-hidden");
    box.removeAttribute("data-asg");
    ensureCombineSelection(false);
    const list = scoresScopeAssignments();
    const chosen = selectedCombineAssignments();
    const pack = combineShowGrid ? combinePack(chosen) : null;
    box.innerHTML =
      '<div class="combine-box">' +
        '<div class="score-focus-bar"><h3>' + t("整合分數", "Combine scores") + "</h3>" +
          '<button type="button" class="btn" id="t-combine-close">' + t("返回成績表", "Back to scores") + "</button></div>" +
        '<p class="hint">' + t(
          "勾選目前年級和科目的作業。全選會勾全部。只選功課勾功課，只選測驗勾統測。每格用成績表同一計分：有長題而且長題已入分時用總分，否則用 MC 選定的一次。空白是未交。百分比按該份滿分計算，最後一欄是這些百分比的平均。",
          "Tick assignments in the current form and subject. Select all ticks every one. Homework ticks homework, and Test ticks uniform tests. Each cell uses the same counted score as the results table: the total when a written mark is in, otherwise the counted MC try. A blank cell is not submitted. Percents use that paper’s full marks, and the last column averages those percents."
        ) + "</p>" +
        '<div class="actions">' +
          '<button type="button" class="btn" id="t-combine-all">' + t("全選", "Select all") + "</button>" +
          '<button type="button" class="btn" id="t-combine-hw">' + t("只選功課", "Homework only") + "</button>" +
          '<button type="button" class="btn" id="t-combine-test">' + t("只選測驗", "Tests only") + "</button>" +
        "</div>" +
        (list.length
          ? '<div class="combine-list">' + list.map((asg) =>
              '<label class="chk"><input type="checkbox" class="combine-asg" value="' + escapeHtml(asg.id) + '"' +
                (combineSelectedIds && combineSelectedIds.has(String(asg.id)) ? " checked" : "") + "> " +
                escapeHtml(combineAsgLabel(asg)) + "</label>"
            ).join("") + "</div>"
          : '<p class="hint">' + t("這個年級和科目未有作業。", "No assignments for this form and subject.") + "</p>") +
        '<div class="actions"><button type="button" class="btn primary" id="t-combine-go">' + t("顯示整合", "Show combined scores") + "</button></div>" +
        (pack
          ? '<div class="actions">' +
              '<button type="button" class="btn" id="t-combine-csv">' + t("下載 CSV", "Download CSV") + "</button>" +
              '<button type="button" class="btn" id="t-combine-print">' + t("列印", "Print") + "</button>" +
            "</div>" +
            '<div class="table-wrap">' + combineTableHtml(pack, chosen) + "</div>"
          : "") +
      "</div>";
    const closeBtn = $("t-combine-close");
    if (closeBtn) closeBtn.onclick = () => {
      combineOpen = false;
      combineShowGrid = false;
      if (refillScores) refillScores({ force: true });
    };
    const applyMode = (mode) => {
      setCombinePickMode(mode);
      if (combineShowGrid && !(combineSelectedIds && combineSelectedIds.size)) {
        combineShowGrid = false;
        status(t("請先勾選至少一份作業。", "Tick at least one assignment."), true);
      }
      if (refillScores) refillScores({ force: true });
    };
    const allBtn = $("t-combine-all");
    const hwBtn = $("t-combine-hw");
    const testBtn = $("t-combine-test");
    if (allBtn) allBtn.onclick = () => applyMode("all");
    if (hwBtn) hwBtn.onclick = () => applyMode("H");
    if (testBtn) testBtn.onclick = () => applyMode("U");
    box.querySelectorAll(".combine-asg").forEach((inp) => {
      inp.onchange = () => {
        if (!combineSelectedIds) combineSelectedIds = new Set();
        const id = String(inp.value || "");
        if (inp.checked) combineSelectedIds.add(id);
        else combineSelectedIds.delete(id);
      };
    });
    const go = $("t-combine-go");
    if (go) go.onclick = () => {
      if (!combineSelectedIds || !combineSelectedIds.size) {
        combineShowGrid = false;
        status(t("請先勾選至少一份作業。", "Tick at least one assignment."), true);
        if (refillScores) refillScores({ force: true });
        return;
      }
      combineShowGrid = true;
      if (refillScores) refillScores({ force: true });
    };
    if (pack && $("t-combine-csv")) $("t-combine-csv").onclick = () => downloadCombineCsv(pack, chosen);
    if (pack && $("t-combine-print")) $("t-combine-print").onclick = () => printCombinePack(pack, chosen);
  }

  function focusAsgOrder(a, b) {
    const c = String((a && a.createdAt) || "").localeCompare(String((b && b.createdAt) || ""));
    if (c) return c;
    const sameType = asgWorkType(a) && asgWorkType(a) === asgWorkType(b);
    const na = asgWorkNo(a);
    const nb = asgWorkNo(b);
    if (sameType && na != null && nb != null && na !== nb) return na - nb;
    return String((a && a.id) || "").localeCompare(String((b && b.id) || ""));
  }

  function focusScopeAssignments() {
    return scoresScopeAssignments().slice().sort(focusAsgOrder);
  }

  function ensureFocusCompare() {
    const ids = focusScopeAssignments().map((a) => String(a.id));
    const key = ids.join(",");
    if (!focusCompareIds || key !== focusCompareSeen) {
      focusCompareSeen = key;
      focusCompareIds = new Set(ids);
      return;
    }
    const allowed = new Set(ids);
    const next = new Set();
    focusCompareIds.forEach((id) => {
      if (allowed.has(String(id))) next.add(String(id));
    });
    focusCompareIds = next;
  }

  function focusCompareAssignments() {
    ensureFocusCompare();
    return focusScopeAssignments().filter((a) => focusCompareIds && focusCompareIds.has(String(a.id)));
  }

  function focusDeltaText(delta) {
    if (delta == null || !Number.isFinite(Number(delta))) return "";
    const n = Math.round(Number(delta) * 10) / 10;
    if (n > 0) return "+" + n + t("（進步）", " (up)");
    if (n < 0) return "−" + Math.abs(n) + t("（退步）", " (down)");
    return t("0（持平）", "0 (same)");
  }

  function focusDeltaClass(delta) {
    if (delta == null || !Number.isFinite(Number(delta)) || Number(delta) === 0) return "";
    return Number(delta) > 0 ? "focus-up" : "focus-down";
  }

  function focusProgressRows(stu) {
    const want = String(stu.stno);
    let prev = null;
    return focusCompareAssignments().map((asg) => {
      const row = scoreRoster(asg).find((s) => String(s.stno) === want) || null;
      const mark = countedMarkOf(asg, row);
      const pct = mark && mark.pct != null ? mark.pct : null;
      const delta = pct != null && prev != null ? Math.round((pct - prev) * 10) / 10 : null;
      if (pct != null) prev = pct;
      return { asg, row, mark, pct, delta };
    });
  }

  function paintStudentFocus(box) {
    const stu = scoresFocusStudent();
    box.classList.remove("scores-hidden");
    box.removeAttribute("data-asg");
    if (!stu) {
      scoresFocusStno = "";
      box.innerHTML = "<p class='hint'>" + t("找不到這位學生。", "That student is not in this form and subject.") + "</p>";
      return;
    }
    const want = String(stu.stno);
    ensureFocusCompare();
    const scope = focusScopeAssignments();
    const rows = focusProgressRows(stu);
    const scored = rows.filter((item) => item.pct != null);
    const span = scored.length >= 2
      ? (t("最早有分 ", "First scored ") + scored[0].pct + "% · " + t("最近有分 ", "Latest scored ") + scored[scored.length - 1].pct + "% · " + focusDeltaText(Math.round((scored[scored.length - 1].pct - scored[0].pct) * 10) / 10))
      : "";
    const body = rows.map(({ asg, row, pct, delta }) => {
      const absent = !row || row.absent;
      const submitOnly = asgSubmissionOnly(asg);
      const hasMc = asgHasMc(asg);
      const hasW = asgHasWritten(asg);
      const mcCell = submitOnly || !hasMc || absent
        ? "<td>—</td>"
        : "<td>" + (row.mcScore != null ? fmtMark(row.mcScore) + "/" + fmtMark(row.mcMax) : "—") + "</td>";
      const wrCell = submitOnly || !hasW || absent
        ? "<td>—</td>"
        : "<td>" + (row.wScore != null ? fmtMark(row.wScore) + "/" + fmtMark(row.wMax) : "—") + "</td>";
      const totalCell = absent || submitOnly
        ? "<td>—</td>"
        : (hasW
          ? "<td>" + fmtMark(row.total) + "/" + fmtMark(row.totalMax) + (row.complete ? "" : t("（長題未入）", " (written pending)")) + "</td>"
          : "<td>" + (row.mcScore != null ? fmtMark(row.mcScore) + "/" + fmtMark(row.mcMax) : "—") + "</td>");
      const when = row ? studentActivityAt(asg, row) : "";
      const detail = row
        ? '<tr class="stu-detail" data-stno="' + escapeHtml(want) + '" data-asg="' + escapeHtml(asg.id) + '" hidden><td colspan="10">' +
          studentScoreDetailInnerHtml(asg, row) + "</td></tr>"
        : "";
      return '<tr class="stu-row' + (absent ? " is-missing" : "") + '" data-stno="' + escapeHtml(want) + '" data-asg="' + escapeHtml(asg.id) + '"' +
        ' data-absent="' + (absent ? "1" : "0") + '">' +
        "<td>" + escapeHtml(asgTypeLabel(asg) || asg.title || "") + "</td>" +
        "<td>" + (absent ? t("未交", "Not submitted") : t("已交", "Submitted")) + "</td>" +
        mcCell + wrCell + totalCell +
        "<td>" + (pct == null ? "—" : escapeHtml(pct + "%")) + "</td>" +
        '<td class="' + focusDeltaClass(delta) + '">' + (delta == null ? "—" : escapeHtml(focusDeltaText(delta))) + "</td>" +
        (row ? correctionCellHtml(asg, want) : "<td>—</td>") +
        "<td>" + (absent || !row ? "—" : escapeHtml(sourceLabel(row.source, row) || "—")) + "</td>" +
        "<td>" + (when ? escapeHtml(formatAt(when)) : "—") + "</td></tr>" +
        detail;
    }).join("");
    box.innerHTML =
      '<div class="score-focus-bar"><h3>' + escapeHtml(studentPickLabel(stu)) + "</h3>" +
        '<button type="button" class="btn" id="t-score-back">' + t("返回全班", "Back to class") + "</button></div>" +
      '<p class="hint">' + t(
        "勾選要用來比較的作業，或按全選。次序按建立時間，由早到晚。百分比跟成績表同一計分。比上次只跟上一個有百分比的作業比較；未交或未有分留空，不計入升跌。點一列可看原件、手動輸入 MC 答案和派發答案。",
        "Tick the assignments to compare, or select all. Order follows when each assignment was created, earliest first. The percent is the same counted score as the results table. Change is against the previous assignment that has a percent. A blank submission is left empty and is not used for up or down. Tap a row for originals, manual MC entry, and send answers."
      ) + "</p>" +
      (scope.length
        ? '<div class="actions"><button type="button" class="btn" id="t-focus-all">' + t("全選", "Select all") + "</button></div>" +
          '<div class="combine-list">' + scope.map((asg) =>
            '<label class="chk"><input type="checkbox" class="focus-asg" value="' + escapeHtml(asg.id) + '"' +
              (focusCompareIds && focusCompareIds.has(String(asg.id)) ? " checked" : "") + "> " +
              escapeHtml(combineAsgLabel(asg)) + "</label>"
          ).join("") + "</div>"
        : "") +
      (span ? '<p class="focus-span">' + escapeHtml(span) + "</p>" : "") +
      '<div class="table-wrap"><table class="data"><thead><tr>' +
        "<th>" + t("作業", "Assignment") + "</th><th>" + t("繳交", "Submitted") + "</th><th>MC</th><th>" +
        t("長題", "Written") + "</th><th>" + t("總分", "Total") + "</th><th>%</th><th>" + t("比上次", "Vs previous") +
        "</th><th>" + t("已改正", "Corrected") +
        "</th><th>" + t("來源", "Source") + "</th><th>" + t("時間", "Time") + "</th>" +
        "</tr></thead><tbody>" +
        (body || '<tr><td colspan="10">' + t("未有選來比較的作業。", "No assignments selected to compare.") + "</td></tr>") +
        "</tbody></table></div>";
    const back = $("t-score-back");
    if (back) back.onclick = () => clearScoreStudent();
    const allBtn = $("t-focus-all");
    if (allBtn) allBtn.onclick = () => {
      focusCompareIds = new Set(scope.map((a) => String(a.id)));
      paintStudentFocus(box);
    };
    box.querySelectorAll(".focus-asg").forEach((inp) => {
      inp.onchange = () => {
        if (!focusCompareIds) focusCompareIds = new Set();
        const id = String(inp.value || "");
        if (inp.checked) focusCompareIds.add(id);
        else focusCompareIds.delete(id);
        paintStudentFocus(box);
      };
    });
    const recs = [];
    rows.forEach(({ asg }) => assignmentFileRecords(asg.id, want).forEach((rec) => recs.push(rec)));
    bindFileList(box, recs, {
      onDelete: (id) => {
        const rec = (state.files || []).find((f) => f && sameRecId(f.id, id));
        const target = rec && (state.assignments || []).find((a) => a && a.id === rec.assignmentId);
        deleteTeacherMarkedFile(target, id);
      }
    });
    bindScoreDetailActions(box, null);
  }

  function bindScoreDetailActions(box, fallbackAsg) {
    if (!box) return;
    const useAsg = (el) => actionAsg(el, fallbackAsg);
    box.querySelectorAll("[data-merge-stno]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const stno = btn.getAttribute("data-merge-stno");
        const scope = btn.closest(".stu-detail") || box;
        startMergeMark(useAsg(btn), stno, "", selectedOrigIdsFrom(scope, stno));
      };
    });
    box.querySelectorAll("[data-delorig-stno]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const stno = btn.getAttribute("data-delorig-stno");
        const scope = btn.closest(".stu-detail") || box;
        deleteTeacherOriginals(useAsg(btn), stno, selectedOrigIdsFrom(scope, stno));
      };
    });
    box.querySelectorAll("[data-delwork-stno]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteStudentAssignmentWork(useAsg(btn), btn.getAttribute("data-delwork-stno"));
      };
    });
    box.querySelectorAll("input[data-merge-file]").forEach((inp) => {
      inp.onclick = (e) => e.stopPropagation();
      inp.onchange = () => {
        const id = String(inp.getAttribute("data-merge-file") || "");
        if (!id) return;
        if (inp.checked) origPickSkip.delete(id);
        else origPickSkip.add(id);
      };
    });
    box.querySelectorAll("[data-merge-try]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        startMergeMark(useAsg(btn), btn.getAttribute("data-stno"), btn.getAttribute("data-merge-try"));
      };
    });
    box.querySelectorAll("[data-reread-try]").forEach((btn) => {
      btn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        rememberScoreRow(btn, btn.getAttribute("data-stno") || "");
        await rereadMcTry(useAsg(btn), btn.getAttribute("data-stno"), btn.getAttribute("data-reread-try"));
        if (refillScores) refillScores();
      };
    });
    box.querySelectorAll("[data-reselect-try]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        rememberScoreRow(btn, btn.getAttribute("data-stno") || "");
        openTeacherReselect(useAsg(btn), btn.getAttribute("data-stno"), btn.getAttribute("data-reselect-try"));
      };
    });
    box.querySelectorAll("[data-count-try]").forEach((btn) => {
      btn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        rememberScoreRow(btn, btn.getAttribute("data-stno") || "");
        await setCountedTry(useAsg(btn), btn.getAttribute("data-stno"), btn.getAttribute("data-count-try"));
        if (refillScores) refillScores();
      };
    });
    box.querySelectorAll("[data-count-clear]").forEach((btn) => {
      btn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        rememberScoreRow(btn, btn.getAttribute("data-count-clear") || "");
        await setCountedTry(useAsg(btn), btn.getAttribute("data-count-clear"), "");
        if (refillScores) refillScores();
      };
    });
    box.querySelectorAll("[data-continuemark]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const target = useAsg(btn);
        const rec = assignmentFileRecords(target && target.id).find((r) => sameRecId(r.id, btn.getAttribute("data-continuemark")));
        startContinueMark(target, rec);
      };
    });
    box.querySelectorAll("[data-return-stno]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (btn.disabled) return;
        returnStudentScripts(useAsg(btn), btn.getAttribute("data-return-stno"));
      };
    });
    box.querySelectorAll("[data-recall-stno]").forEach((btn) => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        recallStudentScripts(useAsg(btn), btn.getAttribute("data-recall-stno"));
      };
    });
    box.querySelectorAll("input.corr-flag").forEach((inp) => {
      inp.onclick = (e) => e.stopPropagation();
      inp.onchange = async () => {
        const stno = inp.getAttribute("data-stno") || "";
        const done = !!inp.checked;
        const target = useAsg(inp);
        inp.disabled = true;
        const ok = await setStudentCorrected(target, stno, done);
        inp.disabled = false;
        if (!ok) {
          inp.checked = !done;
          status(t("未能儲存改正標記，請再試。", "Could not save the correction mark. Try again."), true);
          return;
        }
        status(done
          ? t("已標記 " + stno + " 已做改正。", "Marked " + stno + " as corrected.")
          : t("已取消 " + stno + " 的改正標記。", "Cleared the correction mark for " + stno + "."));
        const sel = stno
          ? 'tr.stu-row[data-stno="' + stno + '"]' + (target && target.id ? '[data-asg="' + target.id + '"]' : "")
          : "";
        const row = sel ? box.querySelector(sel) : null;
        if (row && row.getAttribute("data-absent") !== "1") {
          row.setAttribute("data-uncorrected", done ? "0" : "1");
          if (scoresSortMode === "uncorrected") applyScoreTableSort(box);
        }
      };
    });
    box.querySelectorAll("input.wscore").forEach((inp) => {
      inp.onclick = (e) => e.stopPropagation();
      const syncUnscored = () => {
        writtenInputDirty(inp);
        const row = inp.closest("tr.stu-row");
        if (!row || row.getAttribute("data-absent") === "1") return;
        row.setAttribute("data-unscored", String(inp.value || "").trim() === "" ? "1" : "0");
        if (scoresSortMode === "unscored") applyScoreTableSort(box);
      };
      inp.oninput = syncUnscored;
      inp.onchange = syncUnscored;
      inp.onkeydown = (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.stopPropagation();
        writtenInputDirty(inp);
        const saveBtn = box.querySelector(".t-save-written");
        if (saveBtn) saveBtn.click();
      };
    });
    box.querySelectorAll(".stu-row").forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest("input,button,label")) return;
        const id = tr.getAttribute("data-stno");
        const asgId = tr.getAttribute("data-asg") || "";
        const det = asgId
          ? box.querySelector('.stu-detail[data-stno="' + id + '"][data-asg="' + asgId + '"]')
          : box.querySelector('.stu-detail[data-stno="' + id + '"]');
        const open = det && !det.hidden;
        box.querySelectorAll(".stu-detail").forEach((d) => { d.hidden = true; });
        box.querySelectorAll(".stu-row").forEach((r) => r.classList.remove("on"));
        if (det && !open) {
          det.hidden = false;
          tr.classList.add("on");
          scoresOpenStno = id;
          scoresOpenAsgId = scoresFocusStno ? asgId : "";
        } else {
          scoresOpenStno = "";
          scoresOpenAsgId = "";
        }
      };
    });
    bindManualMcEditors(box, fallbackAsg, () => { if (refillScores) return refillScores({ force: true }); });
    if (scoresOpenStno) {
      const extra = scoresOpenAsgId ? '[data-asg="' + scoresOpenAsgId + '"]' : "";
      const keep = box.querySelector('.stu-row[data-stno="' + scoresOpenStno + '"]' + extra);
      const det = box.querySelector('.stu-detail[data-stno="' + scoresOpenStno + '"]' + extra);
      if (keep && det) {
        det.hidden = false;
        keep.classList.add("on");
      }
    }
  }

  function renderScores(panel) {
    panel.innerHTML =
      teacherAsgPickerHtml(t("查看哪一份作業", "View which assignment"), { tailHtml: scoreToolsHtml() }) +
      '<div id="t-scorebox"></div>';
    bindTeacherAsgFilters(() => renderScores(panel));
    bindAsgSelect(() => fillScores());
    refillScores = fillScores;
    bindScoreFinder();
    fillScores();
    async function fillScores(opts) {
      const scoreBox = $("t-scorebox");
      const prevAsgId = scoreBox && scoreBox.getAttribute("data-asg");
      const nextAsg = selectedAssignment("t-asg");
      const hasDirty = !!(scoreBox && scoreBox.querySelector("input.wscore.is-dirty"));
      if (hasDirty && prevAsgId && nextAsg && String(nextAsg.id) !== String(prevAsgId)) {
        const prevAsg = (state.assignments || []).find((a) => a && String(a.id) === String(prevAsgId));
        const saved = prevAsg ? await commitWrittenScores(prevAsg, scoreBox, { quiet: false }) : false;
        if (!saved && scoreBox.querySelector("input.wscore.is-dirty")) {
          const sel = $("t-asg");
          if (sel) sel.value = prevAsgId;
          lastAssignmentId = prevAsgId;
          return;
        }
      }
      try {
        const stillDirty = !!(scoreBox && scoreBox.querySelector("input.wscore.is-dirty"));
        if (!(opts && opts.force) && stillDirty && prevAsgId && nextAsg && String(nextAsg.id) === String(prevAsgId)) return;
        if (!stillDirty && !isLocalUiPreview() && Date.now() >= holdRemotePullUntil) {
          const pulled = await pullRemote(state);
          if (Date.now() >= holdRemotePullUntil) {
            state = pulled;
            saveState(state);
          }
        }
      } catch {}
      const asg = selectedAssignment("t-asg");
      const box = $("t-scorebox");
      if (!box) return;
      if (scoresFocusStno && !scoresFocusStillVisible()) {
        scoresFocusStno = "";
        scoresOpenAsgId = "";
      }
      if (overviewOpen) {
        paintOverview(box);
        return;
      }
      if (combineOpen) {
        paintCombineScores(box);
        return;
      }
      if (scoresFocusStno) {
        paintStudentFocus(box);
        return;
      }
      if (!asg) {
        box.innerHTML = "<p class='hint'>" + t("未有作業。", "No assignment.") + "</p>";
        box.removeAttribute("data-asg");
        return;
      }
      box.setAttribute("data-asg", asg.id);
      const { stats } = analysisOf(asg);
      const graded = sortScoreRoster(scoreRoster(asg), asg, scoresSortMode);
      const gradedRows = graded.filter((s) => {
        if (scoresSubmittedOnly && s.absent) return false;
        if (scoresMissingOnly && !s.absent) return false;
        return true;
      });
      const hasMc = asgHasMc(asg);
      const hasW = asgHasWritten(asg);
      const showMarks = !asgSubmissionOnly(asg);
      const withMc = graded.filter((s) => s.mcScore != null && s.mcMax);
      const withWr = graded.filter((s) => s.wScore != null);
      const withTotal = graded.filter((s) => s.complete && s.totalMax);
      const avgMc = withMc.length ? (withMc.reduce((p, s) => p + (s.mcScore || 0), 0) / withMc.length) : 0;
      const wMax = writtenMaxOf(asg);
      const avgWr = withWr.length ? (withWr.reduce((p, s) => p + (s.wScore || 0), 0) / withWr.length) : 0;
      const avgTot = withTotal.length ? (withTotal.reduce((p, s) => p + s.total, 0) / withTotal.length) : 0;
      const writtenN = writtenScriptStudentCount(asg);
      const submittedN = graded.filter((s) => !s.absent).length;
      const missingN = graded.filter((s) => s.absent).length;
      const hasList = officialRowsForAssignment(asg).length > 0;
      const extraTries = hasMc ? graded.reduce((n, s) => n + Math.max(0, s.tries.length - 1), 0) : 0;
      const cols = 8 + (hasMc ? 1 : 0) + (hasW ? 2 : 1) + (hasMc && hasW ? 1 : 0);
      const statBoxes = 1 + (hasList ? 1 : 0) + (hasMc ? 2 : 0) + (hasW ? 2 : 0) + (hasW && hasMc ? 1 : 0);
      const statClass = statBoxes >= 5 ? " five" : statBoxes === 4 ? " four" : "";
      function fmtAvgFrac(score, max) {
        const m = Number(max);
        if (score == null || !m) return "—";
        const pct = Math.round(1000 * Number(score) / m) / 10;
        return t(fmtMark(score) + "/" + fmtMark(max) + "（" + pct + "%）", fmtMark(score) + "/" + fmtMark(max) + " (" + pct + "%)");
      }
      box.innerHTML =
        '<div class="statline' + statClass + '">' +
          '<div><b>' + submittedN + "</b><span>" + t("總繳交人數", "Students submitted") + "</span></div>" +
          (hasList
            ? '<div><b>' + missingN + "</b><span>" + t("未交", "Not submitted") + "</span></div>"
            : "") +
          (showMarks && hasMc
            ? '<div><b>' + withMc.length + "</b><span>" + t("MC 交卷（計分）", "MC scripts (counted)") + "</span></div>" +
              '<div class="stat-score"><b>' + (withMc.length ? fmtAvgFrac(avgMc, withMc[0].mcMax) : "—") + "</b><span>" + t("MC 平均（選定計分）", "MC average (counted try)") + "</span></div>"
            : "") +
          (showMarks && hasW
            ? '<div class="stat-score"><b>' + (withWr.length ? fmtAvgFrac(avgWr, wMax) : "—") + "</b><span>" + t("長題平均", "Average written mark") + "</span></div>" +
              '<div class="stat-score"><b>' + (withTotal.length ? fmtAvgFrac(avgTot, withTotal[0].totalMax) : "—") + "</b><span>" + (hasMc ? t("平均總分（MC+長題）", "Average total (MC+written)") : t("平均長題分", "Average written")) + "</span></div>"
            : "") +
          (hasW && hasMc
            ? '<div><b>' + writtenN + "</b><span>" + t("長題作答紙（人數）", "Written scripts") + "</span></div>"
            : "") +
        "</div>" +
        (extraTries ? '<p class="hint">' + t("另有 ", "Plus ") + extraTries + t(" 次較早上載已存檔。同一批相片只計一次。預設用每人最後一次上載計分；點開學生後可改選較早的一次。", " earlier upload(s) are kept. Photos from the same upload count as one try. The last upload counts by default; open a student to pick an earlier one.") + "</p>" : "") +
        (!showMarks
          ? '<p class="hint">' + t("這份只計算已提交，不設分數。表內不顯示分數或百分比。", "This assignment counts submission only. The table does not show marks or percents.") + "</p>"
          : (hasW ? '<p class="hint">' + t("長題分可在表內手輸入，改完請按「確定長題分數」。也可上載已塗分數圓圈的作答紙。" + (hasMc ? "總分 = MC + 長題。" : "") + "長題平均只計已有長題分數的學生（每人最後一次）。長題作答紙人數含學生上載的原件；同一人多個檔只計 1。", "Type written marks in the table, then tap Save written marks." + (hasMc ? " Total = MC + written." : "") + " You can also upload a marked sheet with score bubbles filled. Written average uses students who already have a written mark (each student’s latest). Written scripts include student-uploaded originals; several files from one student count as 1.") + "</p>" : "")) +
        '<div class="actions">' +
          (showMarks && hasW ? '<button type="button" class="btn primary t-save-written">' + t("確定長題分數", "Save written marks") + "</button>" : "") +
          '<button type="button" class="btn' + (hasW ? "" : " primary") + '" id="t-csv">' + t("下載成績 CSV", "Download CSV") + "</button>" +
          (hasMc
            ? '<button type="button" class="btn" id="t-keypub">' +
              (asgAnswersPublished(asg) ? t("收回 MC 答案", "Hide MC answers") : t("發佈 MC 答案", "Publish MC answers")) +
            "</button>"
            : "") +
          '<button type="button" class="btn" id="t-return">' +
            (asgScriptsReturned(asg) ? t("收回已改卷", "Recall marked scripts") : t("發還已改卷", "Return marked scripts")) +
          "</button>" +
        "</div>" +
        '<div class="s-sec-head"><h3>' + t("各人分數", "Scores") + "</h3>" +
          '<div class="s-sec-head-tools">' +
            '<label class="chk t-score-vis"><input type="checkbox" id="t-score-sub"' + (scoresSubmittedOnly ? " checked" : "") + "> " +
              t("只顯示已交", "Submitted only") + "</label>" +
            '<label class="chk t-score-vis"><input type="checkbox" id="t-score-miss"' + (scoresMissingOnly ? " checked" : "") + "> " +
              t("只顯示有未交", "Missing work only") + "</label>" +
            '<label class="chk t-score-vis"><input type="checkbox" id="t-score-vis"' + (scoresVisible ? " checked" : "") + "> " +
              t("顯示分數", "Show scores") + "</label>" +
            '<label class="t-score-sort">' + t("排序", "Sort") +
              '<select id="t-score-sort">' +
                '<option value="stno"' + (scoresSortMode === "stno" ? " selected" : "") + ">" + t("學號", "Class no.") + "</option>" +
                '<option value="score-asc"' + (scoresSortMode === "score-asc" ? " selected" : "") + ">" + t("分數（低至高）", "Score (low to high)") + "</option>" +
                '<option value="score-desc"' + (scoresSortMode === "score-desc" ? " selected" : "") + ">" + t("分數（高至低）", "Score (high to low)") + "</option>" +
                '<option value="missing"' + (scoresSortMode === "missing" ? " selected" : "") + ">" + t("未交", "Not submitted") + "</option>" +
                '<option value="uncorrected"' + (scoresSortMode === "uncorrected" ? " selected" : "") + ">" + t("未改正", "Not corrected") + "</option>" +
                '<option value="unscored"' + (scoresSortMode === "unscored" ? " selected" : "") + ">" + t("未登分", "No mark yet") + "</option>" +
              "</select></label>" +
          "</div></div>" +
        '<p class="hint">' +         (hasMc
          ? t("點一列可看該生每一次交卷。可選用哪一次計分，並用那一次的原件合併批改。掃描認不到時，可在計分那一次手動輸入答案。提早完成的學生可在該列按「派發答案」，只發還給該生。綠＝對，紅＝錯。多餘邊可在批改頁手動裁走。", "Tap a row to see each attempt. Choose which try counts, and merge that try’s originals for marking. If a scan could not be read, enter the answers on the counted try. For students who finish early, tap Send answers on their row to return only to them. Green = right, red = wrong. Trim extra edges on the mark page.")
          : t("點一列可看該生上載或老師掃描的原件，並合併批改。提早完成的學生可在該列按「派發答案」，只發還給該生。多餘邊可在批改頁手動裁走。", "Tap a row to see uploaded or teacher-scanned originals and merge them for marking. For students who finish early, tap Send answers on their row to return only to them. Trim extra edges on the mark page.")) +
        " " + t("分數旁的「已改正」會即時儲存。未勾選、而且已發還時，該生的成績頁會顯示尚未提交改正。", "Corrected beside the score saves immediately. If it stays unticked after the script is returned, that student sees a reminder that corrections are still outstanding.") + "</p>" +
        '<div class="actions">' +
          (showMarks && hasW ? '<button type="button" class="btn primary t-save-written">' + t("確定長題分數", "Save written marks") + "</button>" : "") +
          '<button type="button" class="btn" id="t-mark-demo">' + t("預覽畫筆批改（示範頁）", "Preview pen marking (demo pages)") + "</button>" +
        "</div>" +
        (showMarks && hasW ? writtenSchemeLegendHtml(asg) : "") +
        '<div class="table-wrap"><table class="data"><thead><tr><th>' + t("學號", "No.") + "</th><th>" + t("班別", "Class") + "</th><th>" + t("類型", "Type") + "</th><th>" + t("姓名", "Name") + "</th>" +
        (hasW
          ? (hasMc ? '<th class="score-cell">MC</th>' : "") + '<th class="score-cell">' + t("長題", "Written") + '</th><th class="score-cell">' + t("總分", "Total") + "</th>"
          : '<th class="score-cell">' + t("分數", "Score") + "</th>") +
        "<th>" + t("已改正", "Corrected") + "</th>" +
        '<th class="score-cell">%</th>' + (hasMc ? "<th>" + t("次數", "Tries") + "</th>" : "") + "<th>" + t("來源", "Source") + "</th><th>" + t("派發答案", "Send answers") + "</th></tr></thead><tbody>" +
        (gradedRows.length ? gradedRows.map((s) => {
          const p = parseStno(s.stno);
          if (s.absent) {
            const dashCells = hasW
              ? (hasMc ? '<td class="score-cell">—</td>' : "") + '<td class="score-cell">—</td><td class="score-cell">—</td>'
              : '<td class="score-cell">—</td>';
            return '<tr class="stu-row is-missing"' + scoreRowAttrs(s, asg, null) + ' data-asg="' + escapeHtml(asg.id) + '">' +
              "<td>" + escapeHtml(s.stno) + "</td><td>" + escapeHtml((p && p.label) || "") + "</td><td>—</td><td>" + escapeHtml(s.name || "") + "</td>" +
              dashCells + correctionCellHtml(asg, s.stno) + '<td class="score-cell">—</td>' + (hasMc ? "<td>0</td>" : "") +
              "<td>" + t("未交", "Not submitted") + "</td><td class=\"return-cell\">—</td></tr>" +
              '<tr class="stu-detail" data-stno="' + escapeHtml(s.stno) + '" data-asg="' + escapeHtml(asg.id) + '" hidden><td colspan="' + cols + '">' +
              studentScoreDetailInnerHtml(asg, s) + "</td></tr>";
          }
          const countedMark = countedMarkOf(asg, s);
          const pct = countedMark && countedMark.pct != null ? countedMark.pct : "";
          const lastId = s.id;
          const lastTry = s.tries.length ? s.tries[s.tries.length - 1] : null;
          const pickedOther = !!(lastId && lastTry && tryMemberIds(lastTry).indexOf(lastId) < 0);
          const returnBtn = studentReturnActionHtml(asg, s.stno);
          const handed = t("已交", "Submitted");
          const scoreCells = !showMarks
            ? (hasW
              ? (hasMc
                ? '<td class="score-cell">' + handed + '</td><td class="score-cell">—</td>'
                : '<td class="score-cell">' + handed + "</td>") + '<td class="score-cell">—</td>'
              : '<td class="score-cell">' + handed + "</td>")
            : (hasW
            ? (hasMc ? '<td class="score-cell">' + (s.mcScore != null ? fmtMark(s.mcScore) + "/" + fmtMark(s.mcMax) : "—") + "</td>" : "") +
              '<td class="score-cell"><input class="wscore" data-stno="' + escapeHtml(s.stno) + '" data-asg="' + escapeHtml(asg.id) + '" data-saved="' + (s.wScore != null ? escapeHtml(String(s.wScore)) : "") + '" type="number" min="0" max="' + s.wMax + '" step="0.5" value="' + (s.wScore != null ? s.wScore : "") + '"> / ' + fmtMark(s.wMax) + "</td>" +
              '<td class="score-cell">' + fmtMark(s.total) + "/" + fmtMark(s.totalMax) + (s.complete ? "" : t("（長題未入）", " (written pending)")) + "</td>"
            : '<td class="score-cell">' + (s.mcScore != null ? fmtMark(s.mcScore) + "/" + fmtMark(s.mcMax) : "—") + "</td>");
          const scoreRank = studentScoreRank(s, asg);
          return '<tr class="stu-row"' + scoreRowAttrs(s, asg, scoreRank) + ' data-asg="' + escapeHtml(asg.id) + '"><td>' + escapeHtml(s.stno) + "</td><td>" + escapeHtml((p && p.label) || "") + "</td><td>" + escapeHtml(parseHwCode(s.hwCode) ? hwDisplay(s.hwCode) : "—") + "</td><td>" + escapeHtml(s.name || "") + "</td>" + scoreCells + correctionCellHtml(asg, s.stno) + '<td class="score-cell">' + pct + "</td>" + (hasMc ? "<td>" + s.tries.length + (pickedOther ? t(" · 已選定", " · picked") : "") + "</td>" : "") + "<td>" + escapeHtml(sourceLabel(s.source, s)) + (s.late ? lateTagHtml() : "") + "</td><td class=\"return-cell\">" + returnBtn + "</td></tr>" +
            '<tr class="stu-detail" data-stno="' + escapeHtml(s.stno) + '" data-asg="' + escapeHtml(asg.id) + '" hidden><td colspan="' + cols + '">' +
            studentScoreDetailInnerHtml(asg, s) +
            "</td></tr>";
        }).join("") : '<tr><td colspan="' + cols + '">' + t("尚未有交卷。", "No scripts yet.") + "</td></tr>") +
        "</tbody></table></div>" +
        (showMarks && asgHasMc(asg)
          ? '<div class="score-block"><h3>' + t("各題答對率", "Item facility") + "</h3>" +
            '<p class="hint">' + t("答對率條用全班選定的計分（預設最後一次）。預設 ≥ 80% 綠色、≥ 60% 橙色、低於 60% 紅色。顏色和百分比可改，並記在這部電腦。下面是各選項佔比。藍框是標準答案。", "The bar uses each student’s counted try (last try by default). Default: 80% or above is green, 60% or above is orange, below 60% is red. Colours and percentages can be changed and are saved on this device. Pills show the share who chose each option. Blue = key.") + "</p>" +
            facilityTuneHtml() +
            '<div class="bars">' + stats.map((st) => {
              const pct = st.pct;
              const band = facilityBandOf(pct);
              return '<div class="bar-item"><div class="bar-row"><span class="qn">Q' + st.q + '</span><span class="k">' + (st.key || "-") + '</span><div class="bar"><i class="' + band.cls + '" data-pct="' + pct + '" style="width:' + pct + '%;background:' + band.color + '"></i></div><span class="pct">' + pct + "%</span></div>" +
                optionShareHtml(st) + "</div>";
            }).join("") + "</div></div>"
          : "") +
        "<h3>" + t("已保留檔案（核實）", "Kept files (verify)") + "</h3>" +
        fileListHtml(assignmentFileRecords(asg.id));
      bindFileList(box, assignmentFileRecords(asg.id), {
        onDelete: (id) => deleteTeacherMarkedFile(asg, id)
      });
      const csvBtn = $("t-csv");
      if (csvBtn) {
        csvBtn.onclick = async () => {
          if (hasW) await commitWrittenScores(asg, box, { quiet: true });
          exportCsv(asg);
        };
      }
      box.querySelectorAll(".t-save-written").forEach((btn) => {
        btn.onclick = async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const ok = await commitWrittenScores(asg, box);
          if (ok) fillScores({ force: true });
        };
      });
      if ($("t-keypub")) $("t-keypub").onclick = () => toggleAssignmentFlag(asg, "answersPublished");
      if ($("t-return")) $("t-return").onclick = () => toggleAssignmentFlag(asg, "scriptsReturned");
      bindFacilityBands(box);
      box.classList.toggle("scores-hidden", !scoresVisible);
      const vis = $("t-score-vis");
      if (vis) {
        vis.onchange = () => {
          scoresVisible = !!vis.checked;
          box.classList.toggle("scores-hidden", !scoresVisible);
        };
      }
      const submittedOnly = $("t-score-sub");
      if (submittedOnly) {
        submittedOnly.onchange = () => {
          scoresSubmittedOnly = !!submittedOnly.checked;
          fillScores({ force: true });
        };
      }
      const missingScore = $("t-score-miss");
      if (missingScore) {
        missingScore.onchange = () => {
          scoresMissingOnly = !!missingScore.checked;
          fillScores({ force: true });
        };
      }
      const sortSel = $("t-score-sort");
      if (sortSel) {
        sortSel.onchange = () => {
          scoresSortMode = sortSel.value || "stno";
          applyScoreTableSort(box);
        };
      }
      if ($("t-mark-demo")) {
        $("t-mark-demo").onclick = () => openMarkStudio({
          demo: true,
          pages: demoScanPages(),
          title: t("示範批改", "Demo marking")
        });
      }
      bindScoreDetailActions(box, asg);
    }
  }

  function enterStudent(info) {
    setSession({
      token: info.token,
      stno: info.stno,
      name: info.name || "",
      realName: info.realName || "",
      subjects: normalizeSubjects(info.subjects),
      role: "student",
      source: info.mode === "blob" ? "blob" : "local"
    });
    setRole("student");
  }

  async function ensureLocalTeachers() {
    let list;
    try {
      list = JSON.parse(localStorage.getItem(TCH_KEY) || "[]");
    } catch {
      list = [];
    }
    if (!Array.isArray(list)) list = [];
    list.forEach((x) => {
      if (x && String(x.user || "").trim().toLowerCase() === "chunsansamwong") x.user = "Sam";
    });
    const seen = new Set();
    list = list.filter((x) => {
      if (!x || !x.user) return false;
      const k = teacherKey(x.user);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    for (let i = 0; i < TEACHER_SEEDS.length; i++) {
      const seed = TEACHER_SEEDS[i];
      if (list.some((x) => teacherKey(x.user) === teacherKey(seed.user))) continue;
      const hashed = await hashPassword(seed.password);
      list.push({
        user: seed.user,
        name: seed.name,
        salt: hashed.salt,
        hash: hashed.hash,
        createdAt: new Date().toISOString()
      });
    }
    localStorage.setItem(TCH_KEY, JSON.stringify(list));
    return list;
  }

  function enterTeacher(info) {
    setSession({
      token: info.token,
      account: String(info.account || info.stno || TEACHER_USER).trim() || TEACHER_USER,
      name: info.name || "",
      role: "teacher",
      source: info.mode === "blob" ? "blob" : "local"
    });
    setRole("teacher");
  }

  async function localTeacherLogin(account, password) {
    const user = teacherKey(account);
    const list = await ensureLocalTeachers();
    const rec = list.find((x) => teacherKey(x.user) === user);
    if (!rec) return { ok: false, error: "auth" };
    const hashed = await hashPassword(password, rec.salt);
    if (!timingEqual(hashed.hash, rec.hash)) return { ok: false, error: "auth" };
    enterTeacher({ token: "local-" + uid(), account: rec.user, name: rec.name || rec.user, mode: "local" });
    return { ok: true, local: true };
  }

  async function repairLocalTeacherSeedIfMatch(account, password) {
    const user = teacherKey(account);
    const seed = TEACHER_SEEDS.find((s) => teacherKey(s.user) === user);
    if (!seed || String(password) !== String(seed.password)) return false;
    const list = await ensureLocalTeachers();
    const rec = list.find((x) => teacherKey(x.user) === user);
    if (!rec) return false;
    const hashed = await hashPassword(password);
    rec.salt = hashed.salt;
    rec.hash = hashed.hash;
    localStorage.setItem(TCH_KEY, JSON.stringify(list));
    return true;
  }

  function cloudLoginDown(remote) {
    return !!(remote && (remote.error === "server" || remote.error === "save"));
  }

  async function loginTeacher(account, password) {
    const user = String(account || "").trim().toLowerCase();
    if (!user || !password) return { ok: false, error: "auth" };
    try {
      const remote = await apiPublic({ op: "teacherLogin", account: user, password });
      if (remote && remote.ok && remote.token) {
        enterTeacher(remote);
        return { ok: true, cloud: remote.mode !== "local" };
      }
      if (remote && remote.error === "auth") return { ok: false, error: "auth" };
      if (cloudLoginDown(remote)) {
        if (await repairLocalTeacherSeedIfMatch(user, password)) return localTeacherLogin(user, password);
        return { ok: false, error: "server" };
      }
      if (remote && remote.mode === "local") return localTeacherLogin(user, password);
      if (remote && remote.error) return { ok: false, error: remote.error };
    } catch {
      if (await repairLocalTeacherSeedIfMatch(user, password)) return localTeacherLogin(user, password);
      return { ok: false, error: "server" };
    }
    return { ok: false, error: "server" };
  }

  async function localChangeTeacherPassword(oldPassword, newPassword) {
    const user = teacherAccount();
    const list = await ensureLocalTeachers();
    const rec = list.find((x) => teacherKey(x.user) === user);
    if (!rec) return { ok: false, error: "old" };
    const check = await hashPassword(oldPassword, rec.salt);
    if (!timingEqual(check.hash, rec.hash)) return { ok: false, error: "old" };
    const next = await hashPassword(newPassword);
    rec.salt = next.salt;
    rec.hash = next.hash;
    localStorage.setItem(TCH_KEY, JSON.stringify(list));
    return { ok: true };
  }

  async function changeTeacherPassword(oldPassword, newPassword, newPassword2) {
    if (String(newPassword || "").length < 4) return { ok: false, error: "password" };
    if (newPassword !== newPassword2) return { ok: false, error: "confirm" };
    const me = getSession();
    if (!me || me.source === "local") return localChangeTeacherPassword(oldPassword, newPassword);
    try {
      const remote = await api({ op: "changeTeacherPassword", oldPassword, newPassword });
      if (remote && remote.ok) {
        if (remote.token) enterTeacher(remote);
        return { ok: true };
      }
      if (remote && (remote.error === "old" || remote.error === "password")) return { ok: false, error: remote.error };
      if (remote && remote.mode === "local") return localChangeTeacherPassword(oldPassword, newPassword);
    } catch {}
    return localChangeTeacherPassword(oldPassword, newPassword);
  }

  function renderTeacherProfile(panel) {
    const me = getSession();
    panel.innerHTML =
      "<h2>" + t("老師個人資料", "Teacher profile") + "</h2>" +
      '<dl class="profile-dl">' +
        "<dt>" + t("帳戶名", "Account") + "</dt><dd>" + escapeHtml((me && me.account) || "") + "</dd>" +
        "<dt>" + t("顯示名稱", "Name") + "</dt><dd>" + escapeHtml((me && me.name) || (me && me.account) || "") + "</dd>" +
      "</dl>" +
      (me && me.source === "local"
        ? '<p class="warn">' + t("目前只連到這部電腦。改密碼只影響本機。", "You are on this device only. A password change stays local.") + "</p>"
        : "") +
      '<form class="card" id="tp-pass" method="post" autocomplete="off" style="margin-top:16px">' +
        "<h3>" + t("更改密碼", "Change password") + "</h3>" +
        "<label>" + t("舊密碼", "Current password") + '<input id="tp-old" type="password" autocomplete="off"></label>' +
        "<label>" + t("新密碼（至少 4 位）", "New password (at least 4 characters)") + '<input id="tp-new" type="password" autocomplete="off"></label>' +
        "<label>" + t("確認新密碼", "Confirm new password") + '<input id="tp-new2" type="password" autocomplete="off"></label>' +
        '<button type="submit" class="btn primary">' + t("儲存新密碼", "Save new password") + "</button>" +
        '<p id="tp-err" hidden></p>' +
      "</form>";
    $("tp-pass").onsubmit = async (e) => {
      e.preventDefault();
      const err = $("tp-err");
      const result = await changeTeacherPassword($("tp-old").value, $("tp-new").value, $("tp-new2").value);
      if (!result.ok) {
        err.hidden = false;
        err.style.color = "var(--danger)";
        err.textContent = authErrorText(result.error);
        return;
      }
      $("tp-old").value = "";
      $("tp-new").value = "";
      $("tp-new2").value = "";
      err.hidden = false;
      err.style.color = "var(--success)";
      err.textContent = t("密碼已更新。", "Password updated.");
    };
  }

  function authErrorText(code) {
    if (code === "stno") return t("請輸入有效學號（例：4101 或 4A01）。", "Enter a valid class no. (e.g. 4101 or 4A01).");
    if (code === "password") return t("密碼至少 4 個字元。", "Password must be at least 4 characters.");
    if (code === "exists") return t("此學號已有帳戶，請直接登入。", "This class no. already has an account. Please sign in.");
    if (code === "auth") return t("學號或密碼不正確。", "Class no. or password is incorrect.");
    if (code === "old") return t("舊密碼不正確。", "Current password is incorrect.");
    if (code === "confirm") return t("兩次輸入的密碼不一致。", "The two passwords do not match.");
    if (code === "subjects") return t("請至少選一個科目：企會財(中文)、BAFS(ENG)、經濟(中文)、ECON(ENG)、商業基礎 BF。", "Choose at least one subject: BAFS (Chinese), BAFS(ENG), ECON (Chinese), ECON(ENG), Business Fundamentals.");
    if (code === "missing") return t("找不到這個帳戶。", "This account was not found.");
    if (code === "forbidden") return t("只有指定老師可改學生或老師資料。", "Only the designated teacher can change student or teacher records.");
    if (code === "empty") return t("檔案沒有可更新的列。", "The file has no rows to update.");
    if (code === "size") return t("檔案列數太多。請分批上載。", "Too many rows. Upload in smaller batches.");
    if (code === "server" || code === "save") return t("雲端暫時無法登入，請稍後再試。", "Cloud sign-in is unavailable. Please try again shortly.");
    return t("未能完成。請再試。", "Could not complete. Please try again.");
  }

  async function localRegister(stno, password, name, subjects) {
    const list = loadLocalAccounts();
    if (list.some((a) => a.stno === stno)) return { ok: false, error: "exists" };
    const picked = clampSubjectsToForm(subjects, formOfStno(stno));
    if (!picked.length) return { ok: false, error: "subjects" };
    const hashed = await hashPassword(password);
    list.push({ stno, name: name || "", realName: "", subjects: picked, salt: hashed.salt, hash: hashed.hash, createdAt: new Date().toISOString() });
    saveLocalAccounts(list);
    enterStudent({ token: "local-" + uid(), stno, name: name || "", realName: "", subjects: picked, mode: "local" });
    return { ok: true, local: true };
  }

  async function localLogin(stno, password) {
    const acc = loadLocalAccounts().find((a) => a.stno === stno);
    if (!acc) return { ok: false, error: "auth" };
    const hashed = await hashPassword(password, acc.salt);
    if (!timingEqual(hashed.hash, acc.hash)) return { ok: false, error: "auth" };
    enterStudent({ token: "local-" + uid(), stno, name: acc.name || "", realName: acc.realName || "", subjects: acc.subjects, mode: "local" });
    return { ok: true, local: true };
  }

  async function localChangePassword(oldPassword, newPassword) {
    const me = getSession();
    if (!me) return { ok: false, error: "auth" };
    const list = loadLocalAccounts();
    const acc = list.find((a) => a.stno === me.stno);
    if (!acc) return { ok: false, error: "old" };
    const check = await hashPassword(oldPassword, acc.salt);
    if (!timingEqual(check.hash, acc.hash)) return { ok: false, error: "old" };
    const next = await hashPassword(newPassword);
    acc.salt = next.salt;
    acc.hash = next.hash;
    saveLocalAccounts(list);
    return { ok: true };
  }

  async function registerStudent(stnoRaw, password, password2, name, subjects) {
    const stno = normalizeStno(stnoRaw);
    if (!stno) return { ok: false, error: "stno" };
    if (String(password || "").length < 4) return { ok: false, error: "password" };
    if (password !== password2) return { ok: false, error: "confirm" };
    const picked = clampSubjectsToForm(subjects, formOfStno(stno));
    if (!picked.length) return { ok: false, error: "subjects" };
    try {
      const remote = await apiPublic({ op: "register", stno, password, name: name || "", subjects: picked });
      if (remote && remote.ok && remote.token) {
        enterStudent(remote);
        return { ok: true, cloud: remote.mode !== "local" };
      }
      if (remote && remote.error === "exists") return { ok: false, error: "exists" };
      if (remote && (remote.error === "stno" || remote.error === "password" || remote.error === "subjects")) return { ok: false, error: remote.error };
      if (cloudLoginDown(remote)) {
        if (isLocalHost()) return localRegister(stno, password, name, picked);
        return { ok: false, error: "server" };
      }
      if (remote && remote.mode === "local") return localRegister(stno, password, name, picked);
    } catch {
      return { ok: false, error: "server" };
    }
    return { ok: false, error: "server" };
  }

  async function loginStudent(stnoRaw, password) {
    const stno = normalizeStno(stnoRaw);
    if (!stno) return { ok: false, error: "stno" };
    if (!password) return { ok: false, error: "auth" };
    try {
      const remote = await apiPublic({ op: "login", stno, password });
      if (remote && remote.ok && remote.token) {
        enterStudent(remote);
        return { ok: true, cloud: remote.mode !== "local" };
      }
      if (remote && remote.error === "auth") {
        const local = await localLogin(stno, password);
        return local.ok ? { ok: true, local: true } : { ok: false, error: "auth" };
      }
      if (remote && remote.error === "stno") return { ok: false, error: "stno" };
      if (cloudLoginDown(remote)) {
        if (isLocalHost()) return localLogin(stno, password);
        return { ok: false, error: "server" };
      }
      if (remote && remote.mode === "local") return localLogin(stno, password);
    } catch {
      return { ok: false, error: "server" };
    }
    return { ok: false, error: "server" };
  }

  async function changeStudentPassword(oldPassword, newPassword, newPassword2) {
    if (String(newPassword || "").length < 4) return { ok: false, error: "password" };
    if (newPassword !== newPassword2) return { ok: false, error: "confirm" };
    const me = getSession();
    if (!me || me.source === "local") return localChangePassword(oldPassword, newPassword);
    try {
      const remote = await api({ op: "changePassword", oldPassword, newPassword });
      if (remote && remote.ok) {
        if (remote.token) enterStudent(remote);
        return { ok: true };
      }
      if (remote && (remote.error === "old" || remote.error === "password")) return { ok: false, error: remote.error };
      if (remote && remote.mode === "local") return localChangePassword(oldPassword, newPassword);
    } catch {}
    return localChangePassword(oldPassword, newPassword);
  }

  function renderProfile() {
    const box = $("app-student");
    const me = getSession();
    if (!me) {
      renderGate();
      return;
    }
    const p = parseStno(me.stno);
    box.innerHTML =
      "<h2>" + t("個人資料", "Profile") + "</h2>" +
      '<dl class="profile-dl">' +
        "<dt>" + t("帳戶名", "Account") + "</dt><dd>" + escapeHtml(me.stno) + "</dd>" +
        "<dt>" + t("學號", "Class no.") + "</dt><dd>" + escapeHtml(stnoLabel(me.stno)) + (p ? "" : "") + "</dd>" +
        "<dt>" + t("年級", "Form") + "</dt><dd>" + escapeHtml(formLabel(formOfStno(me.stno))) + "</dd>" +
        "<dt>" + t("暱稱", "Nickname") + "</dt><dd>" + escapeHtml(me.name || "—") + "</dd>" +
        "<dt>" + t("真實姓名", "Real name") + "</dt><dd>" + escapeHtml(me.realName || t("由老師填寫", "Entered by the teacher")) + "</dd>" +
        "<dt>" + t("科目", "Subjects") + "</dt><dd>" + escapeHtml(subjectsLabel(me.subjects)) +
          "<div class='hint'>" + t("註冊時選定，不能自行更改。若選錯請老師在學生頁改正。", "Chosen at sign-up and cannot be changed here. Ask the teacher to correct it on the Students page.") + "</div></dd>" +
      "</dl>" +
      (me.source === "local"
        ? '<p class="warn">' + t("此帳戶目前只存在這部電腦。到學校網站請再建立一次，才能在其他裝置登入。", "This account exists only on this device. Create it again on the school site to sign in elsewhere.") + "</p>"
        : "") +
      '<form class="card" id="pf-pass" method="post" autocomplete="off" style="margin-top:16px">' +
        "<h3>" + t("更改密碼", "Change password") + "</h3>" +
        "<label>" + t("舊密碼", "Current password") + '<input id="pf-old" type="password" autocomplete="off"></label>' +
        "<label>" + t("新密碼（至少 4 位）", "New password (at least 4 characters)") + '<input id="pf-new" type="password" autocomplete="off"></label>' +
        "<label>" + t("確認新密碼", "Confirm new password") + '<input id="pf-new2" type="password" autocomplete="off"></label>' +
        '<button type="submit" class="btn primary">' + t("儲存新密碼", "Save new password") + "</button>" +
        '<p id="pf-err" hidden></p>' +
      "</form>" +
      '<p style="margin-top:16px"><button type="button" class="btn" id="pf-back">' + t("返回作業", "Back to assignments") + "</button></p>";
    $("pf-back").onclick = () => {
      studentView = "home";
      renderApp();
    };
    $("pf-pass").onsubmit = async (e) => {
      e.preventDefault();
      const err = $("pf-err");
      const result = await changeStudentPassword($("pf-old").value, $("pf-new").value, $("pf-new2").value);
      if (!result.ok) {
        err.hidden = false;
        err.style.color = "var(--danger)";
        err.textContent = authErrorText(result.error);
        return;
      }
      $("pf-old").value = "";
      $("pf-new").value = "";
      $("pf-new2").value = "";
      err.hidden = false;
      err.style.color = "var(--success)";
      err.textContent = t("密碼已更新。", "Password updated.");
    };
  }

  async function onStuLogin(e) {
    e.preventDefault();
    gateError("");
    const result = await loginStudent($("login-stno").value, $("login-pass").value);
    if (!result.ok) {
      gateError(authErrorText(result.error));
      return false;
    }
    if (result.local) status(t("此帳戶只存在這部電腦。", "This account exists only on this device."), true);
    else status("");
    if (window.HTMSGate && HTMSGate.clearSecretInputs) HTMSGate.clearSecretInputs(document);
    studentView = "home";
    bootApp();
    return false;
  }

  async function onStuRegister(e) {
    e.preventDefault();
    gateError("");
    const result = await registerStudent($("reg-stno").value, $("reg-pass").value, $("reg-pass2").value, $("reg-name").value.trim(), readSubjectPicks("reg"));
    if (!result.ok) {
      gateError(authErrorText(result.error));
      return false;
    }
    if (result.local) status(t("帳戶已建立，但只存在這部電腦。到學校網站請再建立一次。", "Account created on this device only. Create it again on the school site."), true);
    else status(t("帳戶已建立。", "Account created."));
    if (window.HTMSGate && HTMSGate.clearSecretInputs) HTMSGate.clearSecretInputs(document);
    studentView = "home";
    bootApp();
    return false;
  }

  async function onTeacherLogin(e) {
    e.preventDefault();
    gateError("");
    const result = await loginTeacher($("tch-user") && $("tch-user").value, $("tch-pass") && $("tch-pass").value);
    if (!result.ok) {
      gateError(result.error === "auth"
        ? t("帳戶或密碼不正確。", "Account or password is incorrect.")
        : authErrorText(result.error));
      if ($("tch-pass")) $("tch-pass").select();
      return false;
    }
    if (result.local) status(t("未能連上雲端，老師頁只存在這部電腦。", "Cloud unavailable; the teacher page is on this device only."), true);
    else status("");
    if (window.HTMSGate && HTMSGate.clearSecretInputs) HTMSGate.clearSecretInputs(document);
    bootApp();
    return false;
  }

  async function bootApp() {
    state = isolateTeacherState(loadState());
    state = isolateTeacherState(await pullRemote(state));
    saveState(state);
    renderApp();
  }

  function start() {
    const params = new URLSearchParams(location.search);
    const q = (params.get("lang") || "").toLowerCase();
    state = isolateTeacherState(loadState());
    readTeacherAsgFilters();
    $("btn-zh").onclick = () => setLang(false);
    $("btn-en").onclick = () => setLang(true);
    if ($("gate-tab-stu")) $("gate-tab-stu").onclick = () => { showGatePane("student"); showStuForm("login"); };
    if ($("gate-tab-tch")) $("gate-tab-tch").onclick = () => { showGatePane("teacher"); };
    if ($("link-stu-register")) $("link-stu-register").onclick = () => showStuForm("register");
    if ($("link-stu-login")) $("link-stu-login").onclick = () => showStuForm("login");
    if ($("stu-login")) $("stu-login").onsubmit = onStuLogin;
    if ($("stu-register")) $("stu-register").onsubmit = onStuRegister;
    if ($("reg-stno") && !$("reg-stno").dataset.formSubjBound) {
      $("reg-stno").dataset.formSubjBound = "1";
      $("reg-stno").addEventListener("input", syncRegSubjectPicks);
    }
    if ($("gate-tch")) $("gate-tch").onsubmit = onTeacherLogin;
    if ($("btn-profile")) {
      $("btn-profile").onclick = () => {
        const role = getRole();
        if (role === "teacher") {
          teacherTab = "profile";
          renderApp();
          return;
        }
        if (role !== "student") return;
        studentView = "profile";
        renderApp();
      };
    }
    $("btn-logout").onclick = () => {
      clearSession();
      clearRole();
      studentView = "home";
      teacherTab = "work";
      if ($("tch-user")) $("tch-user").value = "";
      if ($("tch-pass")) $("tch-pass").value = "";
      if ($("login-pass")) $("login-pass").value = "";
      status("");
      renderGate();
    };
    if (!cloudWatchBound) {
      cloudWatchBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && getRole() === "student") refreshCloud({ silent: true });
      });
    }
    if ((params.get("preview") || "") === "scan-review" && isLocalHost()) {
      seedScanReviewPreview();
    }
    if ((params.get("preview") || "") === "student" && isLocalHost()) {
      seedStudentUiPreview();
      studentView = "home";
    }
    if ((params.get("preview") || "") === "teacher-results" && isLocalHost()) {
      seedTeacherResultsPreview();
    }
    if ((params.get("preview") || "") === "irene-students" && isLocalHost()) {
      seedIreneStudentsPreview();
    }
    if ((params.get("preview") || "") === "teachers" && isLocalHost()) {
      seedTeachersPreview();
    }
    setLang(q === "en");
    if ((params.get("sheet") || "") === "written") {
      showWrittenSheetPreview();
      return;
    }
    if ((params.get("preview") || "") === "student" && isLocalHost()) return;
    if ((params.get("preview") || "") === "teacher-results" && isLocalHost()) {
      renderApp();
      return;
    }
    if ((params.get("preview") || "") === "irene-students" && isLocalHost()) {
      renderApp();
      return;
    }
    if ((params.get("preview") || "") === "scan-review" && isLocalHost()) {
      renderApp();
      openScanReviewDemo();
      return;
    }
    if (getRole()) bootApp();
    else renderGate();
  }

  function seedScanReviewPreview() {
    enterTeacher({
      token: "preview-local",
      account: "Sam",
      name: "Sam Wong",
      mode: "local"
    });
    teacherTab = "scan";
    teacherAsgForm = "5";
    teacherAsgSubject = "BAFS-ENG";
    lastAssignmentId = "preview-scan-hw2";
    cloudOk = true;
    roster = [
      { stno: "4101", name: "Alex", realName: "Chan Tai Man", subjects: ["BAFS-ENG"] },
      { stno: "4108", name: "Bo", realName: "Lee", subjects: ["BAFS-ENG"] }
    ];
    state = {
      schoolName: "HTMS",
      assignments: [{
        id: "preview-scan-hw2",
        title: "HW2 · Written",
        workType: "H",
        workNo: 2,
        subject: "BAFS-ENG",
        form: "5",
        hasMc: false,
        hasWritten: true,
        writtenN: 3,
        writtenMax: 12,
        writtenEach: 0,
        open: true,
        createdBy: "Sam",
        n: 10,
        key: []
      }],
      mcSubmissions: [],
      pdfSubmissions: [],
      writtenScores: [],
      files: [],
      classLists: [
        { form: "5", subject: "BAFS-ENG", stno: "5102", realName: "Official Student", name: "Off" },
        { form: "4", subject: "ECON-CHI", stno: "3999", realName: "Other Form", name: "Nope" }
      ]
    };
  }

  async function openScanReviewDemo() {
    const asg = (state.assignments || [])[0];
    if (!asg) return;
    const spec = {
      kind: "written",
      n: 10,
      subject: asg.subject,
      title: asg.title,
      schoolName: state.schoolName,
      lang: "en"
    };
    const marked = rasterizeSheet(spec, { stno: "4101", hwCode: "H02", writtenScore: 8 });
    const extra = rasterizeSheet(spec, { stno: "4101", hwCode: "H02" });
    const blank = rasterizeSheet(spec, {});
    const rowOf = (canvas, read, file) => ({
      ok: true,
      kind: "written",
      sourceName: file,
      file,
      assignmentId: asg.id,
      stno: read.stnoOk ? read.stno : "",
      stnoOk: !!read.stnoOk,
      stnoGuess: String(read.stno || ""),
      stnoLabel: read.stnoLabel || "",
      preview: canvas,
      hwCode: read.hwOk ? read.hwCode : "",
      hwOk: !!read.hwOk,
      writtenOk: !!read.writtenOk,
      writtenScore: read.writtenOk ? read.writtenScore : null,
      writtenItems: [],
      sheetOk: !!read.ok,
      flags: Array.isArray(read.flags) ? read.flags.slice() : []
    });
    const r1 = readSheetAuto(marked, { n: 10, forceKind: "written" }) || {};
    const r2 = readSheetAuto(extra, { n: 10, forceKind: "written" }) || {};
    const r3 = readSheetAuto(blank, { n: 10, forceKind: "written" }) || {};
    lastReview = [
      rowOf(marked, r1, "4101-p1.jpg"),
      rowOf(extra, r2, "4101-p2.jpg"),
      rowOf(blank, r3, "unmarked.jpg")
    ];
    await reviewTeacherScanBatch(lastReview, asg);
  }

  function seedTeachersPreview() {
    enterTeacher({
      token: "preview-local",
      account: "Sam",
      name: "Sam Wong",
      mode: "local"
    });
    teacherTab = "teachers";
    cloudOk = true;
    teacherList = [
      { user: "Sam", name: "Sam Wong" },
      { user: "irene", name: "Irene", forms: ["4", "5", "6"], subjects: ["ECON-CHI"] },
      { user: "kristy", name: "Kristy" },
      { user: "lily", name: "Lily", slots: [{ form: "6", subject: "ECON-CHI" }] }
    ];
    state = {
      schoolName: "HTMS",
      assignments: [],
      mcSubmissions: [],
      pdfSubmissions: [],
      writtenScores: [],
      files: [],
      classLists: []
    };
  }

  function seedIreneStudentsPreview() {
    enterTeacher({
      token: "preview-local",
      account: "irene",
      name: "Irene",
      mode: "local"
    });
    teacherTab = "students";
    cloudOk = true;
    roster = [
      { stno: "4102", name: "Gaoo Pak Ham", realName: "高鉑涵", subjects: ["ECON-ENG"] },
      { stno: "4113", name: "noah", realName: "沈智航", subjects: ["ECON-CHI"] }
    ];
    myTeacherScope = { slots: [{ form: "4", subject: "ECON-ENG" }] };
    state = {
      schoolName: "HTMS",
      assignments: [],
      mcSubmissions: [],
      pdfSubmissions: [],
      writtenScores: [],
      files: [],
      classLists: [
        { form: "4", subject: "ECON-ENG", stno: "4201", realName: "Irene Student", name: "Ire" },
        { form: "5", subject: "BAFS-ENG", stno: "5101", realName: "Hidden From Irene", name: "Hid" }
      ]
    };
  }

  function seedTeacherResultsPreview() {
    enterTeacher({
      token: "preview-local",
      account: "Sam",
      name: "Sam Wong",
      mode: "local"
    });
    teacherTab = "scores";
    teacherAsgForm = "5";
    teacherAsgSubject = "BAFS-ENG";
    teacherAsgFiltersReady = true;
    lastAssignmentId = "preview-hw1-bafs";
    scoresOpenStno = "";
    cloudOk = true;
    roster = [
      { stno: "2764", name: "2G64", realName: "Chan Tai Man", subjects: ["BAFS-ENG"] },
      { stno: "4102", name: "Gaoo", realName: "Eric", subjects: ["BAFS-ENG"] },
      { stno: "4112", name: "Jayden", realName: "Lee", subjects: ["BAFS-ENG"] },
      { stno: "6224", name: "Yannis", realName: "簡子悠", subjects: ["BAFS-ENG"] },
      { stno: "6225", name: "Unread", realName: "No Answers", subjects: ["BAFS-ENG"] }
    ];
    state = {
      schoolName: "HTMS",
      assignments: [{
        id: "preview-hw1-bafs",
        title: "HW1 · Homework 1 - No MCQs, with 5 written questions (full marks 12)",
        workType: "H",
        workNo: 1,
        subject: "BAFS-ENG",
        form: "5",
        hasMc: false,
        hasWritten: true,
        writtenN: 5,
        writtenMax: 12,
        open: true,
        createdBy: "Sam",
        returnedStnos: [],
        correctedStnos: ["4102"]
      }, {
        id: "preview-mc-unread",
        title: "U28 · MC scan unread",
        workType: "U",
        workNo: 28,
        subject: "BAFS-ENG",
        form: "5",
        hasMc: true,
        hasWritten: true,
        writtenN: 2,
        writtenMax: 12,
        n: 4,
        key: ["A", "B", "C", "D"],
        mcMarkEach: 1,
        open: true,
        createdBy: "Sam"
      }],
      mcSubmissions: [{
        id: "preview-mc-6224",
        assignmentId: "preview-mc-unread",
        stno: "6224",
        name: "Yannis",
        answers: ["", "", "", ""],
        score: 0,
        max: 4,
        source: "teacher-scan",
        at: "2026-10-20T00:05:00.000Z"
      }, {
        id: "preview-mc-5110",
        assignmentId: "preview-mc-unread",
        stno: "5110",
        name: "Lam",
        answers: ["A", "B", "C", "D"],
        source: "teacher-scan",
        at: "2026-10-20T01:00:00.000Z"
      }],
      pdfSubmissions: [{
        id: "preview-pdf-4112",
        assignmentId: "preview-hw1-bafs",
        stno: "4112",
        source: "scan",
        at: new Date().toISOString()
      }, {
        id: "preview-pdf-6225",
        assignmentId: "preview-mc-unread",
        stno: "6225",
        name: "Unread",
        source: "teacher-scan",
        at: "2026-10-20T00:06:00.000Z"
      }],
      writtenScores: [{
        id: "preview-wr-2764",
        assignmentId: "preview-hw1-bafs",
        stno: "2764",
        score: 0,
        max: 12,
        source: "manual",
        at: new Date().toISOString()
      }, {
        id: "preview-wr-4102",
        assignmentId: "preview-hw1-bafs",
        stno: "4102",
        score: 8,
        max: 12,
        source: "manual",
        at: new Date().toISOString()
      }, {
        id: "preview-wr-5110-hw",
        assignmentId: "preview-hw1-bafs",
        stno: "5110",
        score: 10,
        max: 12,
        source: "teacher-manual",
        at: "2026-10-20T01:10:00.000Z"
      }, {
        id: "preview-wr-5111-hw",
        assignmentId: "preview-hw1-bafs",
        stno: "5111",
        score: 6,
        max: 12,
        source: "teacher-manual",
        at: "2026-10-20T01:12:00.000Z"
      }, {
        id: "preview-wr-5110-mc",
        assignmentId: "preview-mc-unread",
        stno: "5110",
        score: 9,
        max: 12,
        source: "teacher-manual",
        at: "2026-10-20T01:20:00.000Z"
      }],
      files: [{
        id: "preview-official-hw1",
        assignmentId: "preview-hw1-bafs",
        fileName: "HW1_answers.pdf",
        source: "official-answer",
        kind: "official",
        at: new Date().toISOString()
      }],
      classLists: [
        { form: "5", subject: "BAFS-ENG", stno: "5101", realName: "Wong Absent", name: "Abs" },
        { form: "5", subject: "BAFS-ENG", stno: "5108", realName: "Cheung Missing", name: "Miss" },
        { form: "5", subject: "BAFS-ENG", stno: "5110", realName: "Lam Combined", name: "Lam" },
        { form: "5", subject: "BAFS-ENG", stno: "5111", realName: "Ho Partial", name: "Ho" },
        { form: "5", subject: "BAFS-ENG", stno: "5201", realName: "Class B", name: "Bee" },
        { form: "4", subject: "ECON-CHI", stno: "4101", realName: "Other Class", name: "Keep" }
      ]
    };
  }

  function seedStudentUiPreview() {
    enterStudent({
      token: "preview-local",
      stno: "4123",
      name: "Sam Wong Testing",
      subjects: ["ECON-ENG", "ECON-CHI"],
      mode: "local"
    });
    const now = Date.now();
    lastAssignmentId = "preview-hw2-eng";
    const previewMarkPage = (label, tint) => {
      const c = document.createElement("canvas");
      c.width = 720;
      c.height = 980;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = tint;
      ctx.fillRect(36, 36, c.width - 72, c.height - 72);
      ctx.fillStyle = "#111827";
      ctx.font = "bold 42px sans-serif";
      ctx.fillText(label, 72, 140);
      ctx.font = "28px sans-serif";
      ctx.fillText("Marked script preview", 72, 190);
      return c.toDataURL("image/jpeg", 0.72);
    };
    const markAt = new Date(now - 3600000).toISOString();
    const markP1 = previewMarkPage("Page 1", "#fde68a");
    const markP2 = previewMarkPage("Page 2", "#bfdbfe");
    state = {
      schoolName: "HTMS",
      assignments: [
        {
          id: "preview-hw2-chi",
          title: "HW 02 書 Ch 1",
          workType: "H",
          workNo: 2,
          subject: "ECON-CHI",
          form: "4",
          hasMc: false,
          hasWritten: true,
          open: true,
          writtenN: 3,
          writtenMax: 100,
          deadline: new Date(now + 2 * 86400000 + 3 * 3600000).toISOString(),
          writtenSource: "書p38-39, 第16, 17, 22題"
        },
        {
          id: "preview-hw2-eng",
          title: "HW2 Ch.1 Basic concepts in economics",
          workType: "H",
          workNo: 2,
          subject: "ECON-ENG",
          form: "4",
          hasMc: false,
          hasWritten: true,
          open: true,
          writtenN: 4,
          writtenEach: 7,
          writtenMax: 28,
          scriptsReturned: true,
          correctionPending: true,
          deadline: new Date(now - 2 * 86400000).toISOString(),
          writtenSource: "Textbook p.38 Q16, 17, 21, 22"
        },
        {
          id: "preview-hw1-eng",
          title: "HW1 Ch.1 Basic concepts in economics",
          workType: "H",
          workNo: 1,
          subject: "ECON-ENG",
          form: "4",
          hasMc: true,
          hasWritten: false,
          open: true,
          n: 15,
          mcMarkEach: 1,
          deadline: new Date(now - 5 * 86400000).toISOString(),
          mcSource: "Textbook Ch.1 MC"
        }
      ],
      mcSubmissions: [{
        id: "preview-mc-hw1",
        assignmentId: "preview-hw1-eng",
        stno: "4123",
        name: "Sam Wong Testing",
        answers: ["A", "B", "C", "D", "A", "B", "C", "D", "A", "B", "C", "D", "A", "B", "C"],
        source: "web",
        at: new Date(now - 6 * 86400000).toISOString()
      }],
      pdfSubmissions: [],
      writtenScores: [{
        id: "preview-wr-4123",
        assignmentId: "preview-hw2-eng",
        stno: "4123",
        score: 21,
        max: 28,
        at: new Date(now - 3600000).toISOString()
      }],
      files: [{
        id: "preview-official-hw2",
        assignmentId: "preview-hw2-eng",
        fileName: "Ch01_eng_TbEx_Ans.pdf",
        source: "official-answer",
        kind: "official",
        at: new Date(now - 1 * 86400000).toISOString()
      }, {
        id: "preview-mark-4123-p1",
        assignmentId: "preview-hw2-eng",
        stno: "4123",
        fileName: "4123-marked-p1.jpg",
        mime: "image/jpeg",
        source: "teacher-scan",
        kind: "written",
        batchId: "preview-mark-4123",
        at: markAt,
        fileUrl: markP1,
        url: markP1
      }, {
        id: "preview-mark-4123-p2",
        assignmentId: "preview-hw2-eng",
        stno: "4123",
        fileName: "4123-marked-p2.jpg",
        mime: "image/jpeg",
        source: "teacher-scan",
        kind: "written",
        batchId: "preview-mark-4123",
        at: markAt,
        fileUrl: markP2,
        url: markP2
      }]
    };
  }

  function showWrittenSheetPreview() {
    if ($("gate")) $("gate").hidden = true;
    if ($("app-student")) $("app-student").hidden = true;
    if ($("app-teacher")) $("app-teacher").hidden = true;
    if ($("btn-logout")) $("btn-logout").hidden = true;
    if ($("btn-profile")) $("btn-profile").hidden = true;
    const root = $("print-root");
    if (!root) return;
    root.innerHTML = "";
    root.style.display = "block";
    document.body.style.background = "#e2e8f0";
    sheetsForPrint({
      kind: "written",
      schoolName: "HTMS",
      subject: lang === "en" ? "ECON-ENG" : "ECON-CHI",
      title: lang === "en" ? "Line spacing preview" : "行距預覽",
      n: 20,
      writtenPages: 1
    }).forEach((sh) => {
      sh.style.margin = "16px auto";
      placeSheet(root, sh);
    });
  }

  async function testCloudOriginals(times) {
    const n = Math.max(1, Math.min(8, Number(times) || 5));
    const asg = selectedAssignment("t-asg") || selectedAssignment("s-asg") || (state.assignments || [])[0];
    const me = getSession();
    const stno = (me && me.stno) || "4101";
    const results = [];
    if (!asg || !me || !me.token) {
      return { pass: false, error: "login", results };
    }
    for (let i = 0; i < n; i++) {
      const canvas = rasterizeSheet({
        kind: "mc",
        n: 12,
        subject: "ECON-CHI",
        title: "PNG-TEST",
        schoolName: "HTMS"
      }, { stno: stno, hwCode: "H03", answers: ["A", "B", "C", "D", "A", "A", "B", "C", "D", "B", "C", "A"] });
      const png = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png");
      });
      const file = new File([png], "teacher-open-" + (i + 1) + ".png", { type: "image/png" });
      const rec = {
        id: uid(),
        assignmentId: asg.id,
        stno,
        fileName: file.name,
        mime: "image/png",
        source: getRole() === "student" ? "student-upload" : "teacher-scan",
        kind: "mc",
        at: new Date().toISOString()
      };
      await persistSubmissionFile(rec, file);
      upsertFileMeta(state, rec);
      try { await idbPut("file:" + rec.id, new Blob(["x"])); } catch {}
      try {
        state = await pullRemote(state);
      } catch {}
      const href = lookupFileHref(rec);
      let reachable = false;
      try {
        const blob = await openCloudFile(rec.id, rec);
        reachable = !!(blob && blob.size > 20);
      } catch {
        reachable = false;
      }
      results.push({
        n: i + 1,
        file: file.name,
        bytes: file.size,
        href: href || "",
        error: rec.fileError || "",
        ok: !!(href && reachable)
      });
    }
    saveState(state);
    return { pass: results.every((r) => r.ok), results };
  }

  window.MCGrader = { start, selfTest, testCloudOriginals, readSheet, readSheetAuto, renderSheet, parseStno, parseHwCode, normalizeStno, rasterizeSheet, runReviewSim, cropSheetToA4, findSheetCorners, rotateCanvasTurns };
})();
