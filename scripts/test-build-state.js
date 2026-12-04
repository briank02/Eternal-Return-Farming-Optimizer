const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptPath = path.join(__dirname, '..', 'docs', 'script.js');
const source = fs.readFileSync(scriptPath, 'utf8');
const shareExportPath = path.join(__dirname, '..', 'docs', 'share-export.js');
const shareExportSource = fs.readFileSync(shareExportPath, 'utf8');
const fixtureData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data.json'), 'utf8'));

const context = {
    assert,
    console,
    fixtureData,
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    btoa,
    atob,
    localStorage: {
        getItem() { return null; },
        setItem() {}
    },
    document: {
        addEventListener() {},
        getElementById() { return null; }
    }
};

const assertions = `
assert.equal(BUILD_CONFIG[BUILD_TYPES.EARLY].grades.join(','), 'Epic');
assert.equal(BUILD_CONFIG[BUILD_TYPES.LATE].grades.join(','), 'Legend,Mythic');
assert.equal(BUILD_CONFIG[BUILD_TYPES.EARLY].routeEnabled, true);
assert.equal(BUILD_CONFIG[BUILD_TYPES.LATE].routeEnabled, false);
assert.equal(Object.keys(ZONE_COORDINATES).length, Object.keys(fixtureData.mapData).length,
    'Every map area has one route-map coordinate');
assert.deepEqual(Object.keys(ZONE_COORDINATES).sort(), Object.keys(fixtureData.mapData).sort(),
    'Route-map coordinates match the production map areas');
assert.equal(Object.values(ZONE_COORDINATES).every(point =>
    point.x >= 0 && point.x <= ROUTE_MAP_WIDTH && point.y >= 0 && point.y <= ROUTE_MAP_HEIGHT
), true, 'Every route-map coordinate is inside the source image bounds');
assert.equal(resolveInitialBuildType('?mode=late', BUILD_TYPES.EARLY), BUILD_TYPES.LATE);
assert.equal(resolveInitialBuildType('?mode=early', BUILD_TYPES.LATE), BUILD_TYPES.EARLY);
assert.equal(resolveInitialBuildType('', BUILD_TYPES.LATE), BUILD_TYPES.LATE);
assert.equal(resolveInitialBuildType('?mode=unsupported', 'unsupported'), BUILD_TYPES.EARLY);
recommendationOnlyOneZone = true;
recommendationOnlyTwoZones = false;
assert.equal(getRecommendationRouteZoneLimit(BUILD_TYPES.EARLY), 1,
    'The one-zone recommendation filter enforces a one-zone route limit');
recommendationOnlyOneZone = false;
recommendationOnlyTwoZones = true;
assert.equal(getRecommendationRouteZoneLimit(BUILD_TYPES.EARLY), 2,
    'The existing two-zone recommendation filter keeps its two-zone route limit');
assert.equal(getRecommendationRouteZoneLimit(BUILD_TYPES.LATE), null,
    'Route-zone recommendation filters never affect late-game builds');
recommendationOnlyTwoZones = false;
recommendationMaxOneDrone = true;
recommendationZeroDrones = false;
assert.equal(getRecommendationRouteDroneLimit(BUILD_TYPES.EARLY), 1,
    'The one-drone recommendation filter allows at most one drone delivery');
recommendationMaxOneDrone = false;
recommendationZeroDrones = true;
assert.equal(getRecommendationRouteDroneLimit(BUILD_TYPES.EARLY), 0,
    'The zero-drone recommendation filter rejects every drone delivery');
assert.equal(getRecommendationRouteDroneLimit(BUILD_TYPES.LATE), null,
    'Drone recommendation filters never affect late-game builds');
recommendationZeroDrones = false;

items = {
    'Test Epic': {
        type: 'Epic', part: 'Weapon', weaponType: 'TestSword',
        components: ['Zone Material', 'Drone Material']
    },
    'Duplicate Epic': {
        type: 'Epic', part: 'Weapon', weaponType: 'TestSword',
        components: ['Zone Material', 'Drone Material', 'Drone Material']
    },
    'Zone Material': { locations: ['Test Zone'] },
    'Drone Material': { locations: [] }
};
mapData = { 'Test Zone': {} };
recommendationRouteCache.clear();
assert.equal(hasFeasibleRouteWithinZones(['Test Epic'], 1, 1), true,
    'A one-zone route requiring one delivery passes the one-drone filter');
assert.equal(hasFeasibleRouteWithinZones(['Test Epic'], 1, 0), false,
    'The same route is rejected by the zero-drone filter');
assert.deepEqual(getRequiredEarlyRouteMaterials(['Duplicate Epic']),
    ['Zone Material', 'Drone Material', 'Drone Material'],
    'Repeated recipe materials remain separate required units');
assert.equal(hasFeasibleRouteWithinZones(['Duplicate Epic'], 1, 2), true,
    'Two missing copies of one material count as two valid deliveries');
assert.equal(hasFeasibleRouteWithinZones(['Duplicate Epic'], 1, 1), false,
    'A duplicated missing material cannot pass the one-drone filter');
const duplicateMaterialRoute = solveEarlyBuildRoute(new Set(['Duplicate Epic']))[0];
assert.deepEqual(duplicateMaterialRoute.drones, ['Drone Material', 'Drone Material'],
    'Route results preserve both missing copies for delivery');
assert.equal(formatMaterialCountList(duplicateMaterialRoute.drones), 'Drone Material ×2',
    'Repeated delivery materials display with an explicit quantity');
items = {};
mapData = {};
const shareSnapshotFixture = {
    v: SHARE_SNAPSHOT_VERSION,
    p: '12.7',
    m: BUILD_TYPES.EARLY,
    l: 20,
    c: { n: 'Aya', c: 4 },
    i: [{ n: 'Fáfnir', c: 42 }],
    r: { p: ['Forest', 'Chapel'], d: ['Battery'], t: 4 }
};
const encodedShareFixture = encodeShareSnapshot(shareSnapshotFixture);
assert.deepEqual(decodeShareSnapshot(encodedShareFixture), shareSnapshotFixture,
    'Share snapshots round-trip Unicode names through Base64URL');
assert.equal(decodeShareSnapshot('not-valid-json'), null, 'Malformed build links are rejected');
assert.equal(validateShareSnapshot({ ...shareSnapshotFixture, v: 999 }), false,
    'Unknown share snapshot versions are rejected');
const shareLinkFixture = createShareLink(shareSnapshotFixture, 'https://example.com/app/?test=1');
assert.equal(new URL(shareLinkFixture).searchParams.get('mode'), BUILD_TYPES.EARLY);
assert.deepEqual(getSharedSnapshotFromLocation({ hash: new URL(shareLinkFixture).hash }), shareSnapshotFixture,
    'A generated link restores its complete snapshot');
assert.equal(resolveShareReference({ n: 'Old Name', c: 42 }, {
    'Renamed Item': { code: 42 }
}), 'Renamed Item', 'Stable API codes survive an item rename');
assert.equal(resolveShareReference({ n: 'constructor' }, {}), null,
    'Share references only match actual catalog entries');

items = {
    'Test Epic': { code: 42, type: 'Epic', part: 'Head', components: ['Battery', 'Recipe Material'] },
    Battery: { type: 'Common' }
};
mapData = { Forest: { neighbors: [] } };
const importedShareFixture = {
    ...shareSnapshotFixture,
    c: null,
    r: {
        p: ['constructor', 'Forest'],
        d: ['Battery', 'Recipe Material', 'Battery', 'Unknown Material', 'constructor', 42],
        t: 3
    }
};
const importedShareLink = new URL(createShareLink(importedShareFixture, 'https://example.com/app/'));
const importedRoute = restoreSharedBuildFromUrl(importedShareLink).route;
assert.deepEqual(importedRoute.path, ['Forest'], 'Only actual map zones are restored');
assert.deepEqual(importedRoute.variantItems, ['Test Epic'], 'Valid build items still restore by code');
assert.deepEqual(importedRoute.drones, ['Battery', 'Recipe Material', 'Battery'],
    'Known catalog and recipe materials keep their order and quantities while unknown entries are discarded');

const materialText = { dataset: { index: '0' } };
const routeOutput = {
    classList: { remove() {} },
    querySelector() { return null; },
    querySelectorAll(selector) { return selector === '.route-drone-materials' ? [materialText] : []; }
};
displayResults([importedRoute], routeOutput);
const expectedMaterialText = 'Battery ×2, Recipe Material';
assert.equal(materialText.textContent, expectedMaterialText,
    'Route quantities are assigned as text');
assert.equal(routeOutput.innerHTML.includes(expectedMaterialText), false,
    'The HTML template does not include the formatted material list');

earlyBuild.clear();
generatedRoutes = [];
restoredSharedBuild = null;
charLevel = 1;
items = {};
mapData = {};

assert.equal(formatStatValue('moveSpeed', { flat: 0.1, percent: 0.05, baseFlat: 3.5 }), '5% + 0.10',
    'Share/export movement speed values never render as [object Object]');
assert.equal(getShareStatLabel('attackPower'), 'Attack Power',
    'Share/export stat labels resolve the active language instead of rendering [object Object]');
assert.equal(STAT_LABELS.adaptiveForce.ko, '맞춤형 능력치');
assert.equal(Object.values(fixtureData.chars).every(character =>
    character.masteries.every(mastery =>
        ['attackPower', 'skillAmp'].includes(character.adaptiveStatByMastery?.[mastery])
    )), true, 'Every production character and weapon combination has an Adaptive Force target');
assert.equal(Object.keys(HIGH_TIER_MATERIALS).every(material => lateResourceFilters.has(material)), true,
    'Every high-tier material filter starts enabled');
assert.equal(itemMatchesLateResourceFilters('VF Item', { components: ['VF Blood Sample'] }), true);
lateResourceFilters.delete('VF Blood Sample');
assert.equal(itemMatchesLateResourceFilters('VF Item', { components: ['VF Blood Sample'] }), false,
    'Disabling VF Blood Sample excludes VF items');
assert.equal(itemMatchesLateResourceFilters('Character Item', { components: [] }), true,
    'Items without a high-tier material remain available');
lateResourceFilters.add('VF Blood Sample');
assert.notEqual(buildFilterState[BUILD_TYPES.EARLY].substats, buildFilterState[BUILD_TYPES.LATE].substats);
assert.notEqual(recommendationStateByType[BUILD_TYPES.EARLY].priorities, recommendationStateByType[BUILD_TYPES.LATE].priorities);
assert.notEqual(recommendationStateByType[BUILD_TYPES.EARLY].weights, recommendationStateByType[BUILD_TYPES.LATE].weights);
assert.notEqual(recommendationStateByType[BUILD_TYPES.EARLY].passiveSkills, recommendationStateByType[BUILD_TYPES.LATE].passiveSkills);
assert.notEqual(recommendationStateByType[BUILD_TYPES.EARLY].lockedItems, recommendationStateByType[BUILD_TYPES.LATE].lockedItems);
assert.notEqual(recommendationStateByType[BUILD_TYPES.EARLY].excludedItems, recommendationStateByType[BUILD_TYPES.LATE].excludedItems);
assert.equal(matchesRecommendationItemRulePart({ part: 'Head' }, 'All'), true,
    'The All item-rule filter includes every equipment slot');
assert.equal(matchesRecommendationItemRulePart({ part: 'Head' }, 'Head'), true,
    'The item-rule part filter includes its selected slot');
assert.equal(matchesRecommendationItemRulePart({ part: 'Head' }, 'Weapon'), false,
    'The item-rule part filter excludes other slots');
const koreanChestSearchValues = getRecommendationItemRuleSearchValues('Legend Chest', {
    nameKo: '전설 옷',
    part: 'Chest',
    type: 'Legend'
});
assert.equal(matchesSearchTerm('옷', ...koreanChestSearchValues), true,
    'Item-rule search recognizes Korean equipment-part names');
const koreanGloveSearchValues = getRecommendationItemRuleSearchValues('Legend Glove', {
    nameKo: '전설 글러브',
    part: 'Weapon',
    weaponType: 'Glove',
    type: 'Legend'
});
assert.equal(matchesSearchTerm('글러브', ...koreanGloveSearchValues), true,
    'Item-rule search recognizes Korean weapon-type names');
assert.equal(matchesSearchTerm('전설', ...koreanGloveSearchValues), true,
    'Item-rule search recognizes Korean rarity names');
assert.equal(recommendationStateByType[BUILD_TYPES.EARLY].automaticWeights, true);
assert.equal(recommendationStateByType[BUILD_TYPES.LATE].automaticWeights, true);
assert.equal(recommendationStateByType[BUILD_TYPES.EARLY].creditMin, '');
assert.equal(recommendationStateByType[BUILD_TYPES.LATE].creditMax, '');
assert.equal(matchesSearchTerm('Lidailin', 'Li Dailin', fixtureData.chars['Li Dailin'].nameKo), true,
    'Search ignores spaces and capitalization');
assert.equal(matchesSearchTerm('ntpn', 'Nathapon', fixtureData.chars.Nathapon.nameKo), true,
    'Search accepts an ordered subsequence with missing middle letters');
assert.equal(matchesSearchTerm('ㅇㅅㅌㄴ', fixtureData.chars.Justyna.nameKo), true,
    'Search accepts Korean initial consonants');
assert.equal(matchesSearchTerm('ㄴㅌㅍ', '나타폰'), true,
    'Korean initial-consonant search also accepts an ordered subsequence');
assert.equal(matchesSearchTerm('nptn', 'Nathapon'), false,
    'Fuzzy search still preserves the typed character order');
assert.equal(getMythicWeaponVariant('Scarlet Dagger - Dawn', { type: 'Mythic', part: 'Weapon' }), 'Dawn');
assert.equal(getMythicWeaponVariant('Scarlet Dagger - Crimson', { type: 'Mythic', part: 'Weapon' }), 'Crimson');
assert.equal(getMythicWeaponVariant('Crimson Bracelet', { type: 'Mythic', part: 'Arm' }), null,
    'Only Mythic weapon variants receive a Dawn or Crimson indicator');
assert.equal(getMythicWeaponVariant('Scarlet Dagger - Dawn', { type: 'Legend', part: 'Weapon' }), null);
const namedMythicVariants = Object.entries(fixtureData.items)
    .filter(([name]) => / - (Dawn|Crimson)$/.test(name));
assert.equal(namedMythicVariants.length > 0, true);
assert.equal(namedMythicVariants.every(([name, item]) => getMythicWeaponVariant(name, item) !== null), true,
    'Every Dawn and Crimson item in production data receives a variant indicator');
assert.deepEqual(
    Array.from(new Set(namedMythicVariants.map(([name, item]) => getMythicWeaponVariant(name, item)))).sort(),
    ['Crimson', 'Dawn']
);

activeBuildType = BUILD_TYPES.LATE;
const orderedCatalogFixture = [
    ['Mythic Leg', { type: 'Mythic', part: 'Leg' }],
    ['Legend Arm', { type: 'Legend', part: 'Arm' }],
    ['Mythic Gloves', { type: 'Mythic', part: 'Weapon', weaponType: 'Glove' }],
    ['Legend Tonfa', { type: 'Legend', part: 'Weapon', weaponType: 'Tonfa' }],
    ['Legend Leg', { type: 'Legend', part: 'Leg' }],
    ['Mythic Arm', { type: 'Mythic', part: 'Arm' }],
    ['Legend Gloves', { type: 'Legend', part: 'Weapon', weaponType: 'Glove' }],
    ['Mythic Tonfa', { type: 'Mythic', part: 'Weapon', weaponType: 'Tonfa' }]
];
assert.equal(
    orderedCatalogFixture.sort(compareCatalogItems).map(([name]) => name).join('|'),
    'Legend Gloves|Mythic Gloves|Legend Tonfa|Mythic Tonfa|Legend Arm|Mythic Arm|Legend Leg|Mythic Leg',
    'Late catalog groups each weapon or equipment type with Legendary items before Mythic items'
);

items = {
    'Epic Blade A': { type: 'Epic', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 10 } },
    'Epic Blade B': { type: 'Epic', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 20 } },
    'Legend Blade': { type: 'Legend', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 30 } },
    'Mythic Blade': { type: 'Mythic', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 40 } },
    'Legend Chest': {
        type: 'Legend',
        part: 'Chest',
        passiveSkills: [{ name: 'Late Passive' }, { name: 'Second Late Passive' }]
    },
    'Legend Head': { type: 'Legend', part: 'Head' },
    'Legend Arm': { type: 'Legend', part: 'Arm' },
    'Legend Leg': { type: 'Legend', part: 'Leg' },
    'Material': { type: 'Common', part: 'Misc' }
};

assert.equal(isItemEligibleForBuild(items['Epic Blade A'], BUILD_TYPES.EARLY), true);
assert.equal(isItemEligibleForBuild(items['Legend Blade'], BUILD_TYPES.EARLY), false);
assert.equal(isItemEligibleForBuild(items['Legend Blade'], BUILD_TYPES.LATE), true);
assert.equal(isItemEligibleForBuild(items['Mythic Blade'], BUILD_TYPES.LATE), true);
assert.equal(isItemEligibleForBuild(items.Material, BUILD_TYPES.LATE), false);

addItemToBuild('Epic Blade A', BUILD_TYPES.EARLY);
addItemToBuild('Epic Blade B', BUILD_TYPES.EARLY);
assert.equal(earlyBuild.size, 2, 'Early builds preserve same-slot route variants');
assert.equal(lateBuild.size, 0, 'Early and late selections are independent');

addItemToBuild('Legend Blade', BUILD_TYPES.LATE);
addItemToBuild('Mythic Blade', BUILD_TYPES.LATE);
addItemToBuild('Legend Chest', BUILD_TYPES.LATE);
assert.equal(lateBuild.size, 2, 'Late builds allow only one item per equipment slot');
assert.equal(lateBuild.has('Legend Blade'), false);
assert.equal(lateBuild.has('Mythic Blade'), true);
assert.equal(earlyBuild.size, 2, 'Late selections do not modify the early build');
assert.equal(isLateBuildComplete(lateBuild), false, 'Partial late builds are not marked complete');
assert.equal(canSaveLateComparisonBuild(lateBuild), true, 'Partial late builds can be saved for comparison');
const partialLateSnapshot = createLateBuildSnapshot(lateBuild);
assert.deepEqual(Array.from(partialLateSnapshot), ['Mythic Blade', 'Legend Chest'],
    'Comparison snapshots accept builds with fewer than five items');
addItemToBuild('Legend Head', BUILD_TYPES.LATE);
addItemToBuild('Legend Arm', BUILD_TYPES.LATE);
addItemToBuild('Legend Leg', BUILD_TYPES.LATE);
assert.equal(isLateBuildComplete(lateBuild), true, 'A late build is complete only when every slot is filled');
const lateSnapshot = createLateBuildSnapshot(lateBuild);
assert.deepEqual(Array.from(lateSnapshot), ['Mythic Blade', 'Legend Chest', 'Legend Head', 'Legend Arm', 'Legend Leg']);
lateBuild.delete('Legend Leg');
assert.equal(lateSnapshot.includes('Legend Leg'), true, 'Comparison snapshots are independent from later build edits');
lateBuild.clear();
assert.equal(canSaveLateComparisonBuild(lateBuild), false, 'Empty late builds cannot be saved for comparison');
assert.equal(createLateBuildSnapshot(lateBuild), null, 'Empty comparison snapshots are rejected');

buildSelectableStats(BUILD_TYPES.EARLY);
assert.equal(SELECTABLE_STATS.some(stat => stat.id === 'attackPower'), true);
buildPassiveSkillOptions(BUILD_TYPES.LATE);
assert.equal(PASSIVE_SKILL_OPTIONS.some(skill => skill.id === 'Late Passive'), true);
assert.equal(PASSIVE_SKILL_OPTIONS.some(skill => skill.id === 'Second Late Passive'), true,
    'Every passive on a multi-passive item is available as a filter');
assert.deepEqual(getItemPassiveSkills({ passiveSkill: { name: 'Legacy Passive' } }), [{ name: 'Legacy Passive' }],
    'Legacy singular passive data remains readable during migration');

items['Level Scaling Chest'] = {
    type: 'Legend',
    part: 'Chest',
    stats: { attackPower: 5 },
    statsByLv: { attackPower: 3 }
};
DISPLAY_STATS = [{ id: 'attackPower', name: getStatName('attackPower') }];
charLevel = 10;
currentCharacter = null;
assert.equal(getItemStatValue(items['Level Scaling Chest'], 'attackPower'), 35,
    'Item filtering includes the selected level in stats-per-level values');
assert.equal(getItemRecommendationStatParts('Level Scaling Chest', 'attackPower').additive, 35,
    'Recommendation search bounds include stats-per-level values');
assert.equal(calculateItemOnlyBuildStats(['Level Scaling Chest']).attackPower, 35,
    'Recommendation result totals include stats-per-level values');
assert.equal(calculateBuildStats(['Level Scaling Chest']).attackPower, 35,
    'Displayed build totals include stats-per-level values');
delete items['Level Scaling Chest'];
charLevel = 1;

items['Adaptive AP Weapon'] = {
    type: 'Legend', part: 'Weapon', weaponType: 'TestSword', stats: { adaptiveForce: 10 }
};
items['Adaptive Skill Weapon'] = {
    type: 'Legend', part: 'Weapon', weaponType: 'TestStaff', stats: { adaptiveForce: 10 }
};
items['Adaptive Head'] = {
    type: 'Legend', part: 'Head', stats: { adaptiveForce: 5 }
};
chars = {
    Tester: {
        masteries: ['TestSword', 'TestStaff'],
        adaptiveStatByMastery: { TestSword: 'attackPower', TestStaff: 'skillAmp' },
        base: {},
        growth: {}
    }
};
DISPLAY_STATS = ['attackPower', 'adaptiveForce', 'skillAmp'].map(id => ({ id, name: getStatName(id) }));
currentCharacter = null;
assert.equal(calculateItemOnlyBuildStats(['Adaptive AP Weapon', 'Adaptive Head']).adaptiveForce, 15,
    'Preview-card totals keep Adaptive Force as a raw stat');
assert.equal(calculateBuildStats(['Adaptive AP Weapon', 'Adaptive Head']).adaptiveForce, 15,
    'Build totals keep Adaptive Force unresolved when no character is selected');
currentCharacter = 'Tester';
let adaptiveBuildStats = calculateBuildStats(['Adaptive AP Weapon', 'Adaptive Head']);
assert.equal(adaptiveBuildStats.attackPower, 15,
    'Attack-focused character and weapon combinations convert Adaptive Force to Attack Power');
assert.equal(adaptiveBuildStats.adaptiveForce, 0);
adaptiveBuildStats = calculateBuildStats(['Adaptive Skill Weapon', 'Adaptive Head']);
assert.equal(adaptiveBuildStats.skillAmp, 30,
    'Skill-focused character and weapon combinations convert Adaptive Force to twice as much Skill Amp');
assert.equal(adaptiveBuildStats.adaptiveForce, 0);
adaptiveBuildStats = calculateBuildStats(['Adaptive Head']);
assert.equal(adaptiveBuildStats.adaptiveForce, 5,
    'Mixed-focus characters keep Adaptive Force unresolved until their weapon is known');
delete items['Adaptive AP Weapon'];
delete items['Adaptive Skill Weapon'];
delete items['Adaptive Head'];
currentCharacter = null;

assert.equal(solveEarlyBuildRoute(new Set(['Legend Blade'])).length, 0,
    'The route solver must reject late-game equipment');
assert.equal(hasFeasibleRouteWithinZones(['Mythic Blade'], 2), false,
    'Route feasibility checks must remain Early-only');

items = {
    'A Skill Staff': {
        type: 'Legend', part: 'Weapon', weaponType: 'TestStaff', stats: { adaptiveForce: 1 }
    },
    'Z Attack Sword': {
        type: 'Legend', part: 'Weapon', weaponType: 'TestSword', stats: { adaptiveForce: 1 }
    },
    'Adaptive Head': { type: 'Legend', part: 'Head', stats: { adaptiveForce: 9 } },
    'Blank Chest': { type: 'Legend', part: 'Chest', stats: {} },
    'Blank Arm': { type: 'Legend', part: 'Arm', stats: {} },
    'Blank Leg': { type: 'Legend', part: 'Leg', stats: {} }
};
chars = {
    Tester: {
        masteries: ['TestSword', 'TestStaff'],
        adaptiveStatByMastery: { TestSword: 'attackPower', TestStaff: 'skillAmp' },
        base: {},
        growth: {}
    }
};
currentCharacter = 'Tester';
currentWeaponFilter = 'All';
activeBuildType = BUILD_TYPES.LATE;
lateRarityFilters.clear();
lateRarityFilters.add('Legend');
recommendationAutomaticWeights = false;
recommendationConstraints = {};
recommendationPassiveSkills = new Set();
recommendationCreditMin = '';
recommendationCreditMax = '';
DISPLAY_STATS = ['attackPower', 'adaptiveForce', 'skillAmp'].map(id => ({ id, name: getStatName(id) }));

recommendationPriorities = ['attackPower'];
recommendationWeights = { attackPower: 1 };
let adaptiveRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(adaptiveRecommendations[0].items.includes('Z Attack Sword'), true,
    'Attack Power recommendations rank Adaptive Force as Attack Power for the selected weapon');
assert.equal(adaptiveRecommendations[0].stats.attackPower, 10);
assert.equal(adaptiveRecommendations[0].stats.adaptiveForce, 0);

recommendationPriorities = ['skillAmp'];
recommendationWeights = { skillAmp: 1 };
adaptiveRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(adaptiveRecommendations[0].items.includes('A Skill Staff'), true,
    'Skill Amp recommendations rank Adaptive Force as twice as much Skill Amp for the selected weapon');
assert.equal(adaptiveRecommendations[0].stats.skillAmp, 20);
assert.equal(adaptiveRecommendations[0].stats.adaptiveForce, 0);

items = {
    'Legend Weapon': { type: 'Legend', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 10 } },
    'Legend Chest': {
        type: 'Legend',
        part: 'Chest',
        stats: { attackPower: 10 },
        passiveSkills: [{ name: 'Late Passive' }, { name: 'Second Late Passive' }]
    },
    'Legend Head': { type: 'Legend', part: 'Head', stats: { attackPower: 10 } },
    'Legend Arm': { type: 'Legend', part: 'Arm', stats: { attackPower: 10 } },
    'Legend Leg': { type: 'Legend', part: 'Leg', stats: { attackPower: 10 } },
    'Mythic Weapon': { type: 'Mythic', part: 'Weapon', weaponType: 'TestSword', stats: { attackPower: 20 } },
    'Mythic Chest': { type: 'Mythic', part: 'Chest', stats: { attackPower: 20 } },
    'Mythic Head': { type: 'Mythic', part: 'Head', stats: { attackPower: 20 } },
    'Mythic Arm': { type: 'Mythic', part: 'Arm', stats: { attackPower: 20 } },
    'Mythic Leg': { type: 'Mythic', part: 'Leg', stats: { attackPower: 20 } }
};
chars = {
    Tester: { masteries: ['TestSword'], base: {}, growth: {} }
};
currentCharacter = 'Tester';
currentWeaponFilter = 'All';
activeBuildType = BUILD_TYPES.LATE;
recommendationPriorities = ['attackPower'];
recommendationWeights = { attackPower: 1 };
recommendationConstraints = { attackPower: { min: '', max: '' } };
recommendationPassiveSkills = new Set();
recommendationOnlyTwoZones = true;
recommendationLockedItems.clear();
recommendationExcludedItems.clear();
buildDisplayStats(BUILD_TYPES.LATE);

lateRarityFilters.clear();
lateRarityFilters.add('Legend');
let lateCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.equal(Object.values(lateCandidates).flat().every(name => items[name].type === 'Legend'), true,
    'Legend-only recommendations honor the Late rarity filter');
let lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.length > 0, true);
assert.equal(lateRecommendations[0].items.every(name => items[name].type === 'Legend'), true);
assert.equal(lateRecommendations[0].stats.attackPower, 50);

assert.equal(lockRecommendationItem('Mythic Head'), true);
lateCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.deepEqual(lateCandidates.Head, ['Mythic Head'],
    'A locked item overrides the optional Late rarity filter');
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.every(build => build.items.includes('Mythic Head')), true,
    'Every recommendation contains its locked item');
assert.equal(lockRecommendationItem('Legend Head'), true);
assert.equal(recommendationLockedItems.size, 1, 'Only one item can be locked per slot');
assert.equal(recommendationLockedItems.get('Head'), 'Legend Head', 'A new lock replaces the old lock in that slot');
assert.equal(excludeRecommendationItem('Legend Head'), false, 'A locked item cannot also be excluded');
clearRecommendationItemRules();

assert.equal(excludeRecommendationItem('Legend Arm'), true);
lateCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.equal(lateCandidates.Arm.includes('Legend Arm'), false, 'Excluded items are removed from recommendation candidates');
assert.equal(lockRecommendationItem('Legend Arm'), false, 'An excluded item cannot also be locked');
clearRecommendationItemRules();

lateRarityFilters.clear();
lateRarityFilters.add('Mythic');
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations[0].items.every(name => items[name].type === 'Mythic'), true,
    'Mythic-only recommendations are supported');
assert.equal(lateRecommendations[0].stats.attackPower, 100);

lateRarityFilters.add('Legend');
recommendationConstraints.attackPower.min = '90';
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.every(build => build.stats.attackPower >= 90), true,
    'Late recommendations preserve minimum stat constraints');
recommendationConstraints.attackPower = { min: '', max: '60' };
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.every(build => build.stats.attackPower <= 60), true,
    'Late recommendations preserve maximum stat constraints');

recommendationConstraints.attackPower = { min: '', max: '' };
recommendationPassiveSkills = new Set(['Late Passive']);
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.length > 0, true);
assert.equal(lateRecommendations.every(build => build.items.includes('Legend Chest')), true,
    'Late recommendations enforce required passive skills');
recommendationPassiveSkills = new Set(['Second Late Passive']);
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.length > 0, true);
assert.equal(lateRecommendations.every(build => build.items.includes('Legend Chest')), true,
    'Late recommendations enforce a second passive on the same item');
assert.equal(lastRecommendationSearchMetrics.algorithm, 'branch-and-bound');
assert.equal(lastRecommendationSearchMetrics.exact, true);
assert.equal(lastRecommendationSearchMetrics.candidateCombinationCount, 32);
assert.equal(getEffectivePassiveSkills(['Legend Chest', 'Legend Chest']).length, 2,
    'Every passive is represented once even when a multi-passive item is duplicated');

Object.entries(items).forEach(([name, item]) => {
    item.components = [name.startsWith('Legend') ? 'Meteorite' : 'VF Blood Sample'];
});
recommendationPassiveSkills = new Set();
recommendationCreditMin = '';
recommendationCreditMax = '200';
assert.equal(lockRecommendationItem('Legend Chest'), true);
const lockedPartialModel = createRecommendationSearchModel(
    getRecommendationCandidatesBySlot(BUILD_TYPES.LATE),
    true
);
assert.equal(lockedPartialModel.candidatesBySlot.Chest.some(candidate => candidate.name === null), false,
    'A locked slot cannot be left empty in a partial Late build');
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.length > 0, true);
assert.equal(lateRecommendations.every(build => build.items.length === 1), true,
    'A 200-credit maximum produces partial one-item recommendations');
assert.equal(lateRecommendations.every(build => build.items.includes('Legend Chest')), true,
    'Credit-limited partial recommendations preserve locked items');
assert.equal(lateRecommendations.every(build => build.credit === 200), true);
assert.equal(lateRecommendations.every(build => build.items.every(name => items[name].type === 'Legend')), true);
assert.equal(lastRecommendationSearchMetrics.prunedByCredits > 0, true);
clearRecommendationItemRules();

recommendationCreditMin = '500';
recommendationCreditMax = '500';
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(lateRecommendations.length > 0, true);
assert.equal(lateRecommendations.every(build => build.items.length === 1 && build.credit === 500), true,
    'Credit minimum and maximum limits are both enforced');
assert.equal(lateRecommendations.every(build => build.items.every(name => items[name].type === 'Mythic')), true);
recommendationCreditMin = '';
recommendationCreditMax = '';

recommendationPriorities = ['attackPower', 'defense'];
recommendationAutomaticWeights = true;
recommendationWeights = {};
applyAutomaticRecommendationWeights();
assert.equal(recommendationWeights.attackPower, 1);
assert.equal(recommendationWeights.defense, 0.68,
    'Automatic weights use geometric decay based on stat order');

recommendationAutomaticWeights = false;
recommendationWeights = { attackPower: 1, defense: 0 };
assert.equal(scoreStatsForRecommendation(
    { attackPower: 50, defense: 100 },
    { attackPower: 100, defense: 100 }
), 0.5, 'A zero-weight stat must not affect recommendation scores');
recommendationWeights = { attackPower: 0.25, defense: 0.75 };
assert.equal(scoreStatsForRecommendation(
    { attackPower: 100, defense: 0 },
    { attackPower: 100, defense: 100 }
), 0.25, 'Manual weights between zero and one control relative stat importance');
assert.equal(normalizeRecommendationWeight(-1), 0);
assert.equal(normalizeRecommendationWeight(2), 1);

recommendationPriorities = ['attackPower'];
recommendationAutomaticWeights = true;
recommendationWeights = { attackPower: 1 };
lateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);

const exactCandidateSlots = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
const exactModel = createRecommendationSearchModel(exactCandidateSlots);
const exhaustiveBuilds = [];
function enumerateRecommendationBuilds(depth, selectedItems) {
    if (depth === EQUIPMENT_SLOTS.length) {
        const stats = calculateRecommendationBuildStats(selectedItems);
        if (!passesRecommendationConstraints(stats) || !passesRecommendationPassiveRequirements(selectedItems)) return;
        exhaustiveBuilds.push({
            items: [...selectedItems],
            score: scoreStatsForRecommendation(stats, exactModel.normalizers)
        });
        return;
    }
    const slot = EQUIPMENT_SLOTS[depth];
    exactCandidateSlots[slot].forEach(name => {
        selectedItems.push(name);
        enumerateRecommendationBuilds(depth + 1, selectedItems);
        selectedItems.pop();
    });
}
enumerateRecommendationBuilds(0, []);
exhaustiveBuilds.sort((a, b) => b.score - a.score);
assert.deepEqual(
    lateRecommendations.map(build => build.score),
    exhaustiveBuilds.slice(0, RECOMMENDATION_RESULT_LIMIT).map(build => build.score),
    'Branch-and-bound recommendations must match exhaustive top scores on a known search space'
);

items = fixtureData.items;
chars = fixtureData.chars;
const workbookPassiveItems = Object.values(items).filter(item => item.passiveSkills.length > 0);
assert.equal(workbookPassiveItems.length, 321, 'Every workbook item has passive data in the deployed dataset');
assert.equal(workbookPassiveItems.reduce((total, item) => total + item.passiveSkills.length, 0), 345,
    'Every workbook passive association is present in the deployed dataset');
assert.equal(workbookPassiveItems.filter(item => item.passiveSkills.length > 1).length, 24,
    'All workbook multi-passive items are preserved');
assert.equal(items['Red Star'].passiveSkills.map(passive => passive.name).join('|'), 'Blaze Up|Healing Reduction');
assert.equal(items['Sports Watch'].passiveSkills[0].name, 'Vigor - Circulation',
    'The workbook spelling is canonical for Vigor - Circulation');
assert.equal(items['Revenge of Goujian'].passiveSkills.length > 0, true);
assert.equal(items["Vulture's Eye"].passiveSkills.length > 0, true);
assert.equal(items.Fragarach.passiveSkills.length > 0, true);
currentCharacter = 'Aya';
currentWeaponFilter = 'All';
activeBuildType = BUILD_TYPES.LATE;
lateRarityFilters.clear();
BUILD_CONFIG[BUILD_TYPES.LATE].grades.forEach(grade => lateRarityFilters.add(grade));
recommendationPriorities = ['attackPower'];
recommendationAutomaticWeights = true;
recommendationWeights = { attackPower: 1 };
recommendationConstraints = { attackPower: { min: '200', max: '235' } };
recommendationPassiveSkills = new Set();
recommendationOnlyTwoZones = true;
buildDisplayStats(BUILD_TYPES.LATE);
assert.deepEqual(getHighTierMaterialsForItem('Eclipse'), ['Meteorite']);
assert.deepEqual(getHighTierMaterialsForItem('Soul Reaper'), ['Tree of Life']);
assert.deepEqual(getHighTierMaterialsForItem('Fragarach'), ['Mythril']);
assert.deepEqual(getHighTierMaterialsForItem('Elysian Halo'), ['Force Core'],
    'Flattened Meteorite plus Tree of Life recipes are recognized as Force Core');
assert.deepEqual(getHighTierMaterialsForItem('Scarlet Dagger'), ['VF Blood Sample']);
assert.equal(getItemCreditCost('Eclipse'), 200);
assert.equal(getItemCreditCost('Fragarach'), 250);
assert.equal(getItemCreditCost('Elysian Halo'), 350);
assert.equal(getItemCreditCost('Scarlet Dagger'), 500);
assert.equal(getItemCreditCost('Deathadder Queen FC'), 350,
    'Character-specific resource suffixes use the same credit model');
assert.equal(renderSingleStatColumn({ __passiveSkills: [] }).includes(t('totalCredits')), false,
    'Early stat summaries do not receive a credit row');
assert.equal(renderSingleStatColumn({ __passiveSkills: [] }, { creditCost: 350 }).includes('350'), true,
    'Late stat summaries show credits inside the stat list');
assert.deepEqual(getComparisonValueColors(200, 350, true), ['#27ae60', '#e74c3c'],
    'Lower credit use is highlighted as better');
assert.deepEqual(getComparisonValueColors(500, 350, true), ['#e74c3c', '#27ae60']);
const lateCreditComparison = renderComparisonColumns(
    { __passiveSkills: [] },
    { __passiveSkills: [] },
    ['A', 'B'],
    { creditCosts: [200, 350] }
);
assert.equal(lateCreditComparison.includes(t('totalCredits')), true,
    'Late Build A/B comparison includes credits inside the comparison chart');

lateResourceFilters.clear();
lateResourceFilters.add('Force Core');
let forceCoreCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.equal(Object.values(forceCoreCandidates).flat().length > 0, true);
assert.equal(Object.values(forceCoreCandidates).flat().every(name =>
    getHighTierMaterialsForItem(name).includes('Force Core')), true,
    'Late resource filters constrain recommendation candidates');
lateResourceFilters.clear();
Object.keys(HIGH_TIER_MATERIALS).forEach(material => lateResourceFilters.add(material));
const ayaLateRecommendations = generateRecommendedBuilds(BUILD_TYPES.LATE);
assert.equal(ayaLateRecommendations.length > 0, true, 'Real data should produce constrained Late recommendations for Aya');
assert.equal(ayaLateRecommendations.every(build => build.items.length === EQUIPMENT_SLOTS.length), true);
assert.equal(ayaLateRecommendations.every(build => build.stats.attackPower >= 200 && build.stats.attackPower <= 235), true);
assert.equal(ayaLateRecommendations.every(build => build.items.every(name => isItemEligibleForBuild(items[name], BUILD_TYPES.LATE))), true);
assert.equal(ayaLateRecommendations.every(build => !build.items.includes('Celestial Echo')), true,
    'Late recommendations must not give Priya-exclusive equipment to other characters');

let characterCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.equal(characterCandidates.Head.includes('Celestial Echo'), false,
    'Celestial Echo is not a candidate for non-Priya characters');
assert.equal(characterCandidates.Weapon.some(name => items[name].weaponType === 'VFArm'), false,
    'Late VF Prosthetic weapons are not candidates for non-Echion characters');

currentCharacter = 'Priya';
characterCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.deepEqual(characterCandidates.Head, ['Celestial Echo'],
    "Celestial Echo is Priya's only eligible Late head item");

currentCharacter = 'Echion';
characterCandidates = getRecommendationCandidatesBySlot(BUILD_TYPES.LATE);
assert.equal(characterCandidates.Weapon.length > 0, true);
assert.equal(characterCandidates.Weapon.every(name => items[name].weaponType === 'VFArm'), true,
    'Echion can receive Late VF Prosthetic recommendations');

for (const slot of EQUIPMENT_SLOTS) {
    assert.equal(Object.values(items).some(item => item.part === slot && isItemEligibleForBuild(item, BUILD_TYPES.EARLY)), true,
        \`Real data must contain an Early item for \${slot}\`);
    assert.equal(Object.values(items).some(item => item.part === slot && isItemEligibleForBuild(item, BUILD_TYPES.LATE)), true,
        \`Real data must contain a Late item for \${slot}\`);
}
`;

vm.runInNewContext(`${source}\n${shareExportSource}\n${assertions}`, context, { filename: scriptPath });
console.log('Validated early/late build state, recommendation constraints, rarity modes, passives, and route isolation.');
