export default function calculateTotalLevel(skills: Iterable<{ level: number }>): number {
    let total = 0;

    for (let skill of skills) total += skill.level;

    return total;
}
