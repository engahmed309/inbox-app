// بيوقف البناء لو فيه تبويب أو موظف أو علامة «؟» من غير شرح في helpContent.js (والدليل هو مصدر الـPDF)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { HELP, REFERENCE } from '../src/components/content/help/helpContent.js'

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const list = (text, pattern) => [...text.match(pattern)[1].matchAll(/'([a-z_]+)'/g)].map(m => m[1])
const problems = []

const tabs = list(read('src/components/content/ContentView.jsx'), /const TABS = \[([^\]]*)\]/).filter(t => t !== 'guide')
for (const tab of tabs) if (!HELP[`tab.${tab}`]) problems.push(`تبويب من غير شرح: ${tab}`)

const members = [...read('src/components/content/team/TeamView.jsx').match(/const MEMBERS = (.*)/)[1].matchAll(/\['([a-z]+)',/g)].map(m => m[1])
for (const member of members) if (!HELP[`member.${member}`]) problems.push(`موظف من غير شرح: ${member}`)

const settings = list(read('src/screens/ContentSettingsScreen.jsx').replace(/, [A-Z][A-Za-z]*\]/g, ']'), /const SECTIONS = \[(.*)\]/)
for (const key of settings) if (!HELP[`settings.${key}`]) problems.push(`قسم إعدادات من غير شرح: ${key}`)

const walk = (dir) => readdirSync(dir).flatMap(name => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]))
const root = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
for (const file of walk(decodeURIComponent(root)).filter(f => f.endsWith('.jsx')))
  for (const m of readFileSync(file, 'utf8').matchAll(/<Help id="([^"]+)"/g)) if (!HELP[m[1]]) problems.push(`علامة من غير شرح: ${m[1]}`)

const listed = REFERENCE.flatMap(g => g.ids)
for (const id of Object.keys(HELP)) if (!listed.includes(id)) problems.push(`شرح مش ظاهر في الدليل: ${id}`)
for (const id of listed) if (!HELP[id]) problems.push(`الدليل بيشاور على شرح مش موجود: ${id}`)

if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log(`help ok: ${Object.keys(HELP).length} entries, ${tabs.length} tabs, ${members.length} team members`)
