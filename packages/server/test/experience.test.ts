import test from 'node:test';
import assert from 'node:assert/strict';

import Loader from '../src/info/loader';
import Formulas from '../src/info/formulas';
import Skill from '../src/game/entity/character/player/skill/skill';
import calculateTotalLevel from '../src/game/entity/character/player/skill/total-level';

import { Modules } from '@kaetram/common/network';

class TestSkill extends Skill {
    public constructor() {
        super(Modules.Skills.Accuracy);
    }
}

test('rounds accumulated skill experience to hundredths', () => {
    new Loader();

    let skill = new TestSkill();

    for (let i = 0; i < 100; i++) skill.addExperience(1, false);

    assert.equal(skill.experience, 1);

    skill.setExperience(0.14999998);

    assert.equal(skill.experience, 0.15);
});

test('maps and caps experience at the exact level 120 threshold', () => {
    new Loader();

    let maxExperience = Formulas.experienceForLevel(Modules.Constants.MAX_LEVEL),
        skill = new TestSkill();

    assert.equal(Formulas.expToLevel(maxExperience - 0.01), Modules.Constants.MAX_LEVEL - 1);
    assert.equal(Formulas.expToLevel(maxExperience), Modules.Constants.MAX_LEVEL);
    assert.equal(Formulas.levelsToExperience(1, Modules.Constants.MAX_LEVEL), maxExperience);

    skill.setExperience(maxExperience + 1);

    assert.equal(skill.level, Modules.Constants.MAX_LEVEL);
    assert.equal(skill.experience, maxExperience);
    assert.equal(skill.getPercentage(), 1);
    assert.equal(skill.nextExperience, maxExperience);

    skill.setExperience(0);
    skill.addExperience((maxExperience + 1) * 100, false);

    assert.equal(skill.level, Modules.Constants.MAX_LEVEL);
    assert.equal(skill.experience, maxExperience);
});

test('sums all active skill levels into a maximum total level of 2040', () => {
    let maxedSkills = Array.from({ length: 17 }, () => ({ level: Modules.Constants.MAX_LEVEL }));

    assert.equal(calculateTotalLevel(maxedSkills), 2040);
});
