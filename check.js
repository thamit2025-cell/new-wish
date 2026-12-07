import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
let failed=false;
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())walk(file);else if(file.endsWith('.js')){const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});if(result.status!==0)failed=true;}}}
if(spawnSync(process.execPath,['--check','index.js'],{stdio:'inherit'}).status!==0)failed=true;
for(const dir of ['server','scripts','public/js','tests'])walk(dir);
process.exitCode=failed?1:0;
if(!failed)console.log('JavaScript syntax checks passed. This does not verify runtime behavior.');
