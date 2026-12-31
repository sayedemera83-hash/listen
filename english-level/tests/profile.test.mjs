import assert from 'node:assert/strict';import {indicator,profileData,getLabels,formatDate} from '../profile.mjs';
for(const [a,b] of [[10,'strength'],[8,'strength'],[7,'good'],[6,'good'],[5,'practice'],[0,'practice'],['—','notAssessed']])assert.equal(indicator(a),b);
const rows=[{at:20,percent:75},{at:10,percent:80}];assert.equal(profileData(rows).latest.at,20);assert.equal(profileData(rows).chart[0].at,10);assert.equal(profileData([]).latest,null);assert.equal(getLabels('en').strength,'Strength');assert.equal(getLabels('ar').strength,'نقطة قوة');assert.ok(formatDate(20,'en'));
console.log('PASS: profile indicator boundaries, newest attempt, chronological chart, language labels.');
