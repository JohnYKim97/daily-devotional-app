import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { Journal } from '../models/journal.model';
import { JournalHistoryEntry } from '../models/journal-history-entry.model';
import { Observable, Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';

export type JournalStatus = 'loading' | 'ready' | 'error';

@Injectable({ providedIn: 'root' })
export class JournalService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/journal`;

  private _journal = signal<Journal>({
    id: 0,
    date: '',
    favoriteVerse: null,
    notes: '',
  });
  readonly journal = this._journal.asReadonly();

  private _status = signal<JournalStatus>('loading');
  readonly status = this._status.asReadonly();

  private loadSubscription?: Subscription;

  getJournalByDate(date: string): Observable<Journal> {
    return this.http.get<Journal>(`${this.apiUrl}/${date}`);
  }

  saveJournal(journal: Journal): Observable<Journal> {
    return this.http.post<Journal>(this.apiUrl, journal);
  }

  setJournal(journal: Journal): void {
    this._journal.set({
      ...journal,
    });
  }

  updateJournal(date: string, journal: Journal): Observable<Journal> {
    return this.http.put<Journal>(`${this.apiUrl}/${date}`, journal);
  }

  loadJournalForDate(date: string): void {
    // Cancel the previous load so a late response can't replace the current day.
    this.loadSubscription?.unsubscribe();

    // Clear the previous day's entry so it can't be shown or saved under this date.
    this.setJournal({ id: 0, date, favoriteVerse: null, notes: '' });
    this._status.set('loading');

    this.loadSubscription = this.getJournalByDate(date).subscribe({
      next: (journal) => {
        this.setJournal(journal);
        this._status.set('ready');
      },
      error: (err) => {
        // A 404 means there is no entry for this day yet.
        if (err.status === 404) {
          this._status.set('ready');
          return;
        }

        console.error('Error loading journal: ', err);
        this._status.set('error');
      },
    });
  }

  getAllJournals(): Observable<JournalHistoryEntry[]> {
    return this.http.get<JournalHistoryEntry[]>(this.apiUrl);
  }
}
