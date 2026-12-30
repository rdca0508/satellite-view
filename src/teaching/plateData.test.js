import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePlateSteps } from './plateData.js';

const HEADER = 'SeqNum,PlateBoundIdentifer,PlateBoundContinuity,StartLong,StartLat,FinalLong,FinalLat,StepLength(km),AzimuthCenter,VelocityLeft,VelocityAzimuth,VelocityDivergent,VelocityRightLateral,Elevation,SeafloorAge,StepClass,StepContinuity,Orogen';

test('merges continuous typed steps and preserves movement metadata', () => {
  const csv = [
    HEADER,
    '1,NA-PA,FALSE,-122,40,-121,40.5,50,45,13.2,48,-1.2,13.1,-1000,10,OTF,FALSE,FALSE',
    '2,NA-PA,TRUE,-121,40.5,-120,41,50,45,13.1,49,-1.1,13.0,-1000,10,OTF,TRUE,FALSE',
    '3,NA-PA,TRUE,-120,41,-119,41.5,50,45,13.1,49,1.1,13.0,-1000,10,OSR,FALSE,FALSE',
    '4,AF/SA,FALSE,181,0,182,1,50,45,20,90,-20,0,-1000,10,SUB,FALSE,FALSE',
  ].join('\n');

  const { features } = parsePlateSteps(csv);
  assert.equal(features.length, 3);
  assert.equal(features[0].geometry.coordinates.length, 3);
  assert.equal(features[0].properties.__geoArea, '转换边界 · 大洋断层');
  assert.match(features[0].properties.__geoFeatures, /NA 相对 PA.*13\.2 mm\/年.*48°/);
  assert.equal(features[1].properties.__geoArea, '离散边界 · 大洋扩张脊');
  assert.equal(features[2].properties.__geoName, 'AF–SA 板块边界');
  assert.equal(features[2].properties.__geoArea, '汇聚边界 · 俯冲');
  assert.equal(features[2].geometry.coordinates[0][0], -179);
  assert.match(features[2].properties.__geoFeatures, /板块相向运动.*90°/);
});

test('rejects a CSV that does not contain the documented PB2002 columns', () => {
  assert.throws(() => parsePlateSteps('name,geometry\nplate,'));
});

test('bundled Natural Earth data covers all seven continents and four oceans', () => {
  const continents = JSON.parse(readFileSync(new URL('../../public/data/continents.geojson', import.meta.url), 'utf8'));
  const oceans = JSON.parse(readFileSync(new URL('../../public/data/oceans.geojson', import.meta.url), 'utf8'));
  const continentNames = new Set(continents.features.map((feature) => feature.properties.CONTINENT));
  const oceanNames = new Set(oceans.features.map((feature) => feature.properties.name.match(/(?:Arctic|Atlantic|Indian|Pacific) Ocean/i)?.[0].replace(/ Ocean/i, '').toLowerCase()));

  assert.equal(continentNames.size, 7);
  assert.deepEqual([...oceanNames].sort(), ['arctic', 'atlantic', 'indian', 'pacific']);
});

test('bundled PB2002 step data parses typed boundaries and relative movement', () => {
  const csv = readFileSync(new URL('../../public/data/pb2002-steps.csv', import.meta.url), 'utf8');
  const { features } = parsePlateSteps(csv);
  const types = new Set(features.map((feature) => feature.properties.__geoColor));
  const directions = features.map((feature) => feature.properties.__geoFeatures);

  assert.ok(features.length > 500);
  assert.deepEqual([...types].sort(), ['CCB', 'CRB', 'CTF', 'OCB', 'OSR', 'OTF', 'SUB']);
  assert.ok(directions.some((text) => /方位角 \d+°/.test(text)));
});
