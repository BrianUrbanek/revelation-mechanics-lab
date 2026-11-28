import { starter } from '../content/starter.js';
import { startGame, dispatch } from '../engine/reducer.js';
import { validateWorkspace } from '../authoring/validate.js';
import { migrateWorkspace } from '../content/migrate.js';
import { checkpoint, exportReplay, replay } from '../diagnostics/replay.js';
const STORAGE = 'revelation-mechanics-lab-v0.5'; // Deliberately starts a fresh lab; legacy v0.2 saved data remains untouched.
export class Session {
    workspace = structuredClone(starter);
    seed = 10851;
    state;
    commands = [];
    notice = '';
    constructor() {
        try {
            const raw = localStorage.getItem(STORAGE);
            if (raw) {
                const saved = JSON.parse(raw);
                const result = validateWorkspace(migrateWorkspace(saved.workspace));
                if (result.ok && result.workspace) {
                    this.workspace = result.workspace;
                    this.seed = Number(saved.seed) || 10851;
                }
                else
                    this.notice = 'Saved workspace was incompatible; loaded starter fixture.';
            }
        }
        catch {
            this.notice = 'Saved workspace could not be read; starter fixture restored.';
        }
        this.state = startGame(this.workspace, this.seed);
    }
    command(cmd) {
        const result = dispatch(this.state, cmd, this.workspace);
        if (!result.ok) {
            this.notice = result.error;
            return false;
        }
        this.state = result.state;
        this.commands.push(cmd);
        this.notice = '';
        return true;
    }
    restart(seed = this.seed) { this.seed = seed >>> 0 || 1; this.state = startGame(this.workspace, this.seed); this.commands = []; this.notice = 'Experiment restarted with seed ' + this.seed; this.save(); }
    save() { try {
        localStorage.setItem(STORAGE, JSON.stringify({ workspace: this.workspace, seed: this.seed }));
    }
    catch {
        this.notice = 'Browser storage unavailable: export your workspace as JSON.';
    } }
    adopt(next) {
        const result = validateWorkspace(migrateWorkspace(next));
        if (!result.ok) {
            this.notice = result.errors.slice(0, 8).join(' · ');
            return false;
        }
        this.workspace = result.workspace;
        this.restart(this.seed);
        this.notice = 'Validated and applied workspace. A fresh experiment started.';
        return true;
    }
    verify() {
        try {
            const b = exportReplay(this.workspace, this.seed, this.commands);
            const r = replay(b);
            this.notice = r.matched && checkpoint(this.state) === checkpoint(r.state) ? `Replay verified · ${this.commands.length} commands · checkpoint ${checkpoint(this.state)}` : `Replay divergence at command ${r.divergence ?? 'unknown'}`;
        }
        catch (ex) {
            this.notice = ex instanceof Error ? ex.message : String(ex);
        }
    }
    exportBundle() { return exportReplay(this.workspace, this.seed, this.commands); }
    importBundle(v) {
        if (typeof v === 'object' && v !== null && v.format === 'revelation-mechanics-lab-replay') {
            try {
                const b = v;
                const result = replay(b);
                if (!result.matched)
                    throw new Error(`Replay divergence at checkpoint ${result.divergence}`);
                this.workspace = structuredClone(b.workspace);
                this.seed = b.seed;
                this.state = result.state;
                this.commands = structuredClone(b.commands);
                this.notice = `Imported replay · ${this.commands.length} verified commands`;
                this.save();
                return true;
            }
            catch (ex) {
                this.notice = ex instanceof Error ? ex.message : String(ex);
                return false;
            }
        }
        return this.adopt(v);
    }
}
