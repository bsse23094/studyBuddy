import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LibraryFile, readLibrary, isTextSource, sourceContext } from '../../services/library-source';

@Component({
 selector: 'app-study-source',
 standalone: true,
 imports: [CommonModule, FormsModule, RouterLink],
 template: `
  <div class="source-picker">
    <label for="study-source">Source material <span>Optional · text notes</span></label>
    <select id="study-source" [ngModel]="sourceId" (ngModelChange)="choose($event)" [disabled]="disabled">
      <option value="">No source — general topic</option>
      @for (file of files; track file.id) {
        <option [value]="file.id">{{ file.name }}</option>
      }
    </select>
    @if (selected) {
      <p class="source-note">Your selected text excerpt is sent to the AI provider when you submit.
        @if (truncated) { Only the first 12,000 characters will be included. }
      </p>
    } @else if (unavailable) {
      <p class="source-note" role="status">This source is unavailable or cannot be read as text. Choose a text note or continue without one.</p>
    } @else if (!files.length) {
      <p class="source-note">Add a readable text file in the <a routerLink="/documents">library</a>. PDF and image previews are not AI-readable in this version.</p>
    }
  </div>`,
 styles: [`
   .source-picker { display:grid; gap:.3rem; min-width:0; }
   label { color:var(--paper); font-size:.8rem; font-weight:700; display:flex; flex-wrap:wrap; justify-content:space-between; gap:.25rem; }
   label span { color:var(--text-secondary); font-weight:400; }
   select { width:100%; min-height:42px; padding:.5rem .65rem; border:1px solid var(--paper-muted); background:#111; color:var(--paper); font:inherit; }
   .source-note { color:var(--text-secondary); font-size:.78rem; line-height:1.35; margin:0; }
   .source-note a { color:var(--signal); text-decoration:underline; }
 `]
})
export class StudySourceComponent implements OnInit {
 @Input() initialSourceId = '';
 @Input() disabled = false;
 @Output() sourceChange = new EventEmitter<LibraryFile | null>();
 files: LibraryFile[] = [];
 sourceId = '';
 unavailable = false;
 get selected(): LibraryFile | undefined { return this.files.find(file => file.id === this.sourceId); }
 get truncated(): boolean { return !!this.selected && !!sourceContext(this.selected)?.truncated; }
 ngOnInit(): void {
   this.files = readLibrary().filter(isTextSource);
   if (this.initialSourceId) this.choose(this.initialSourceId);
 }
 choose(id: string): void {
   this.sourceId = this.files.some(file => file.id === id) ? id : '';
   this.unavailable = !!id && !this.sourceId;
   this.sourceChange.emit(this.selected || null);
 }
}
