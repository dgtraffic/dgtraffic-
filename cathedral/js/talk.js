// 좋아요와 댓글. 누구나 로그인 없이 쓰고, 글은 Google Firestore(무료)에 모인다.
// 지우기: 만든 기기만 아는 비밀값이 맞거나, 관리자 비밀값이 맞을 때만 숨길 수 있다. 숨긴 것은 아무도 읽을 수 없다.
const POST = '^[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9a-f]{6}$';
export const rulesFor = admin => `rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function sha(s) { return hashing.sha256(s).toHexString().lower(); }
    function made(keys) {
      let d = request.resource.data;
      return d.keys().hasOnly(keys) && d.keys().hasAll(keys) && d.gone == false
        && d.p is string && d.p.matches('${POST}') && d.own is string && d.own.matches('^[0-9a-f]{64}$');
    }
    function hide() {
      let d = request.resource.data;
      return resource.data.gone == false && d.gone == true && d.proof is string && d.proof.size() < 100
        && d.diff(resource.data).affectedKeys().hasOnly(['gone', 'proof'])
        && (sha(d.proof) == resource.data.own || sha(d.proof) == '${admin}');
    }
    match /likes/{id} {
      allow read: if resource.data.gone == false;
      allow create: if made(['p', 'own', 'gone']);
      allow update: if hide();
    }
    match /notes/{id} {
      allow read: if resource.data.gone == false;
      allow create: if made(['p', 'own', 'gone', 'name', 'text'])
        && request.resource.data.name is string && request.resource.data.name.size() >= 1 && request.resource.data.name.size() <= 20
        && request.resource.data.text is string && request.resource.data.text.size() >= 1 && request.resource.data.text.size() <= 300;
      allow update: if hide();
    }
  }
}
`;
export const okProject = p => /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(p);
export const secret = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join('');
export const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const val = v => typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));

export function talk(project) {
  const root = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
  const call = async (path, method, body) => { const r = await fetch(root + path, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }); if (!r.ok) throw Object.assign(new Error('firestore ' + r.status), { status: r.status }); return r.json(); };
  const eq = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: val(v) } });
  const query = (from, p) => ({ from: [{ collectionId: from }], where: { compositeFilter: { op: 'AND', filters: [eq('p', p), eq('gone', false)] } } });
  return {
    async count(from, p) { const r = await call(':runAggregationQuery', 'POST', { structuredAggregationQuery: { structuredQuery: query(from, p), aggregations: [{ alias: 'n', count: {} }] } }); return +(r[0]?.result?.aggregateFields?.n?.integerValue || 0); },
    async notes(p) {       // 문서 이름이 새 글일수록 앞서므로 최근 200개가 온다
      const r = await call(':runQuery', 'POST', { structuredQuery: { ...query('notes', p), limit: 200 } });
      return r.filter(x => x.document).map(({ document: d }) => ({ id: d.name.split('/').pop(), name: d.fields.name.stringValue, text: d.fields.text.stringValue, at: d.createTime })).sort((a, b) => a.at.localeCompare(b.at));
    },
    async add(to, data) {
      const key = secret(), id = String(9e15 - Date.now()).padStart(16, '0') + secret().slice(0, 12);
      await call(`/${to}?documentId=${id}`, 'POST', { fields: fields({ ...data, own: await sha(key), gone: false }) }); return { id, key };
    },
    hide: (from, id, proof) => call(`/${from}/${id}?updateMask.fieldPaths=gone&updateMask.fieldPaths=proof&currentDocument.exists=true`, 'PATCH', { fields: fields({ gone: true, proof }) }),
  };
}
