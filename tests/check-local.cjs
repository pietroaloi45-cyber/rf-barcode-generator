'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path');
for(const [script,local] of [['build-local.cjs',false],['local-package.cjs',false],['app-flow.cjs',true]]){
  const result=spawnSync(process.execPath,[path.join(__dirname,script)],{stdio:'inherit',env:{...process.env,RF_TEST_LOCAL:local?'1':'0'}});
  if(result.error)throw result.error;if(result.status!==0)process.exit(result.status||1);
}
