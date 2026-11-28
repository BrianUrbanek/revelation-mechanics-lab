export function damagePlayer(state, amount, emit, source) {
    const blocked = Math.min(state.player.defense, amount);
    state.player.defense -= blocked;
    const net = Math.max(0, amount - blocked);
    state.player.hp = Math.max(0, state.player.hp - net);
    emit('PLAYER_DAMAGE', `${source}: ${amount} incoming, ${blocked} blocked, ${net} damage`, source, { incoming: amount, blocked, net });
}
export function resolveEffects(state, effects, targetId, emit, source) {
    for (const ef of effects) {
        switch (ef.op) {
            case 'damage_enemy': {
                const enemy = state.actors.find(e => e.id === targetId && e.hpCurrent > 0);
                if (!enemy)
                    throw new Error('Damage requires living enemy');
                enemy.hpCurrent = Math.max(0, enemy.hpCurrent - ef.amount);
                emit('DAMAGE', `${enemy.name} takes ${ef.amount} damage${enemy.hpCurrent === 0 ? ' and is defeated' : ''}`, source, { target: enemy.id, value: ef.amount });
                break;
            }
            case 'damage_range_band': {
                const focus = state.actors.find(e => e.id === targetId && e.hpCurrent > 0);
                if (!focus)
                    throw new Error('Range sweep requires living enemy in selected band');
                const band = focus.rangeBand;
                const enemies = state.actors.filter(e => e.hpCurrent > 0 && e.rangeBand === band);
                emit('RANGE_SWEEP', `Striking ${enemies.length} enemies in ${band} band`, source, { band, count: enemies.length });
                for (const e of enemies) {
                    e.hpCurrent = Math.max(0, e.hpCurrent - ef.amount);
                    emit('DAMAGE', `${e.name} takes ${ef.amount} damage${e.hpCurrent === 0 ? ' and is defeated' : ''}`, source, { target: e.id, value: ef.amount, band });
                }
                break;
            }
            case 'move_enemy_band': {
                const e = state.actors.find(a => a.id === targetId && a.hpCurrent > 0);
                if (!e)
                    throw new Error('Reposition requires living enemy');
                const prior = e.rangeBand;
                e.rangeBand = ef.to;
                emit('REPOSITION', `${e.name}: ${prior} → ${ef.to} range band`, source, { target: e.id, from: prior, to: ef.to });
                break;
            }
            case 'damage_player':
                damagePlayer(state, ef.amount, emit, source);
                break;
            case 'grant_defense':
                state.player.defense += ef.amount;
                emit('DEFEND', `Gained ${ef.amount} defense`, source);
                break;
            case 'collect_clues': {
                const world = state.world.find(x => x.id === ef.worldId && !x.expired);
                if (!world)
                    throw new Error('Clue source unavailable');
                const gained = Math.min(world.countersCurrent.clues ?? 0, ef.amount);
                world.countersCurrent.clues = (world.countersCurrent.clues ?? 0) - gained;
                state.player.clues += gained;
                emit('CLUE_COLLECTED', `Collected ${gained} clues from ${world.name}`, source, { worldId: world.id, gained });
                break;
            }
            case 'change_world_counter': {
                const world = state.world.find(x => x.id === ef.worldId && !x.expired);
                if (!world)
                    throw new Error('World card unavailable');
                const prior = world.countersCurrent[ef.counter];
                if (prior === undefined)
                    throw new Error('Unknown counter');
                world.countersCurrent[ef.counter] = Math.max(0, prior + ef.delta);
                emit('COUNTER', `${world.name}: ${ef.counter} ${prior} → ${world.countersCurrent[ef.counter]}`, source);
                break;
            }
            case 'delay_world_card': {
                const world = state.world.find(x => x.id === ef.worldId && !x.expired);
                if (!world || world.timerCurrent === null)
                    throw new Error('No timer to delay');
                world.timerCurrent += ef.amount;
                emit('DELAY', `${world.name} delayed ${ef.amount} turns`, source);
                break;
            }
            case 'apply_status': {
                const enemy = ef.target === 'enemy' ? state.actors.find(e => e.id === targetId && e.hpCurrent > 0) : null;
                if (ef.target === 'enemy' && !enemy)
                    throw new Error('Status requires living enemy');
                if (enemy && !enemy.tags.includes(ef.status))
                    enemy.tags.push(ef.status);
                emit('STATUS', `${ef.status} applied to ${enemy?.name ?? 'player'}`, source);
                break;
            }
        }
    }
}
export function reactToAttack(state, emit, source) {
    for (const w of state.world) {
        if (w.expired || !w.onAttack)
            continue;
        const before = w.countersCurrent[w.onAttack.counter] ?? 0;
        w.countersCurrent[w.onAttack.counter] = Math.max(0, before + w.onAttack.delta);
        if (before !== w.countersCurrent[w.onAttack.counter])
            emit('WORLD_TRIGGER', `${w.name}: attack destroys ${before - (w.countersCurrent[w.onAttack.counter] ?? 0)} ${w.onAttack.counter}`, source);
    }
}
export function advanceWorld(state, emit) {
    for (const enemy of state.actors) {
        if (enemy.hpCurrent <= 0)
            continue;
        if (enemy.tags.includes('suppressed')) {
            enemy.tags = enemy.tags.filter(t => t !== 'suppressed');
            emit('ENEMY_SUPPRESSED', `${enemy.name} skips attack`, 'enemy');
            continue;
        }
        damagePlayer(state, enemy.intentDamage, emit, enemy.name);
    }
    for (const world of state.world) {
        if (world.expired || world.timerCurrent === null)
            continue;
        world.timerCurrent = Math.max(0, world.timerCurrent - 1);
        emit('WORLD_TICK', `${world.name} timer: ${world.timerCurrent}`, 'environment');
        if (world.timerCurrent === 0) {
            world.expired = true;
            emit('WORLD_EXPIRED', `${world.name} resolves!`, 'environment');
            if (world.onExpire)
                resolveEffects(state, world.onExpire, null, emit, world.name);
        }
    }
}
