<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Job tracker</title>
<style>
:root{--bg:#e9ebee;--card:#fff;--ink:#17181a;--mute:#5d636b;--line:#cdd1d6;--orange:#e87500;--done:#18794e;color-scheme:light}
@media(prefers-color-scheme:dark){:root{--bg:#121314;--card:#1e2022;--ink:#f2f3f4;--mute:#a2a8af;--line:#383c41;--done:#4cc38a;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.4 "Arial Narrow","Roboto Condensed",system-ui,sans-serif}
main{max-width:780px;margin:auto;padding:12px}
header{background:#17181a;color:#fff;border-bottom:8px solid var(--orange);padding:16px}
h1{margin:0;font-size:clamp(34px,10vw,64px);line-height:1}
#now{font-size:24px;font-weight:700;margin-top:8px}
#conn{float:right;font-size:14px}
select,input,button{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:4px;min-height:40px;padding:4px 10px}
button{cursor:pointer;font-weight:700}
.flags{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.flags button.on{border-color:var(--done);color:var(--done)}
details{background:var(--card);border-left:8px solid var(--line);margin-bottom:6px}
details.active{border-color:var(--orange)}
details.complete{border-color:var(--done)}
summary{cursor:pointer;padding:12px;display:grid;grid-template-columns:1fr auto;gap:6px;font-size:20px;font-weight:700}
progress{grid-column:1/-1;width:100%;height:10px;accent-color:var(--orange)}
.complete progress{accent-color:var(--done)}
.row{display:grid;grid-template-columns:40px 1fr 70px auto auto;gap:6px;align-items:center;padding:6px 12px;border-top:1px solid var(--line)}
.row input{width:100%}
small{color:var(--mute)}
</style>
</head>
<body>
<header><span id="conn">Connecting</span><h1 id="po"></h1><div id="name"></div><div id="now"></div></header>
<main>
  <div class="flags"><select id="jobs" aria-label="PO number"></select><button id="sample_approved"></button><button id="ship_info_received"></button></div>
  <div id="stages"></div>
  <small>Open a stage, enter the pieces you finished, then press Add. A negative number fixes a mistake.</small>
</main>
<script src="/supabase.js"></script>
<script src="/config.js"></script>
<script>
const db = supabase.createClient(CONFIG.url, CONFIG.key);
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' });
const flags = { sample_approved: ['Sample approved', 'Sample not approved'], ship_info_received: ['Split-ship info received', 'Waiting on split-ship info'] };
let po = new URLSearchParams(location.search).get('po'), job, built = '';

async function load() {
  const jobs = await db.from('jobs').select().order('created_at', { ascending: false });
  if (jobs.error) return $('now').textContent = 'Could not load: ' + jobs.error.message;
  job = jobs.data.find(j => j.po === po) || jobs.data[0];
  if (!job) return $('now').textContent = 'No jobs yet. Add one with create_job.';
  po = job.po;
  const rows = await db.from('progress').select().eq('po', po).order('stage_order').order('size_order');
  if (rows.error) return $('now').textContent = 'Could not load: ' + rows.error.message;
  $('jobs').replaceChildren(...jobs.data.map(j => new Option('PO ' + j.po, j.po, false, j.po === po)));
  render(rows.data);
}

async function call(fn, args) {
  const { error } = await db.rpc(fn, args);
  if (error) alert('Not saved: ' + error.message);
  load();
}

// Build inputs once per job so a live update never wipes what someone is typing.
function build(rows) {
  built = po;
  const boxes = {};
  for (const r of rows) {
    if (!boxes[r.stage]) {
      const d = el('details'); d.dataset.stage = r.stage;
      const s = el('summary'); s.append(el('span', r.stage), el('span'), el('progress'));
      d.append(s); boxes[r.stage] = d;
    }
    const row = el('div', '', 'row'); row.dataset.size = r.size;
    const input = el('input'); input.type = 'number'; input.inputMode = 'text'; input.placeholder = 'Qty'; input.ariaLabel = `${r.stage} ${r.size} quantity`;
    const send = n => n && call('add_count', { p_po: r.po, p_stage: r.stage, p_size: r.size, p_delta: n });
    const add = el('button', 'Add'); add.onclick = () => { send(parseInt(input.value, 10)); input.value = ''; };
    const all = el('button', 'All'); all.onclick = () => confirm(`Mark all ${r.size} done for ${r.stage}?`) && send(r.ordered);
    row.append(el('b', r.size), el('span'), input, add, all);
    boxes[r.stage].append(row);
  }
  $('stages').replaceChildren(...Object.values(boxes));
}

function render(rows) {
  if (built !== po) build(rows);
  $('po').textContent = 'PO ' + po;
  $('name').textContent = job.name + (job.due ? `, ship date ${job.due}` : '');
  const active = [];
  let complete = true;
  for (const d of $('stages').children) {
    const set = rows.filter(r => r.stage === d.dataset.stage);
    const done = set.reduce((a, r) => a + r.done, 0), total = set.reduce((a, r) => a + r.ordered, 0);
    if (done < total) complete = false;
    if (done && done < total) active.push(d.dataset.stage);
    d.className = done === total ? 'complete' : done ? 'active' : '';
    const [, count, bar] = d.firstChild.children;
    count.textContent = `${done} / ${total}`; bar.max = total; bar.value = done;
    for (const r of set) d.querySelector(`[data-size="${r.size}"] span`).textContent = `${r.done} of ${r.ordered}`;
  }
  const next = [...$('stages').children].find(d => d.className !== 'complete');
  $('now').textContent = complete ? 'Shipped complete' : active.length ? 'In progress: ' + active.join(', ') : 'Waiting to start: ' + next.dataset.stage;
  for (const [key, [yes, no]] of Object.entries(flags)) {
    $(key).textContent = job[key] ? yes : no;
    $(key).className = job[key] ? 'on' : '';
    $(key).onclick = () => confirm(`Change to "${job[key] ? no : yes}"?`) && call('set_flag', { p_po: po, p_flag: key, p_value: !job[key] });
  }
}

$('jobs').onchange = e => { po = e.target.value; history.replaceState(null, '', '?po=' + encodeURIComponent(po)); load(); };
db.channel('floor')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, load)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'progress' }, load)
  .subscribe(status => {
    $('conn').textContent = status === 'SUBSCRIBED' ? 'Live' : 'Offline, reconnecting';
    if (status === 'SUBSCRIBED') load();
  });
load();
</script>
</body>
</html>
