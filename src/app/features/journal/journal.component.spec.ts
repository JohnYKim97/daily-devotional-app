import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DateService } from '../../core/services/date.service';
import { environment } from '../../../environments/environment';
import { JournalComponent } from './journal.component';

const DAY_ONE = '2026-01-01';
const DAY_TWO = '2026-01-02';

describe('JournalComponent', () => {
  let component: JournalComponent;
  let fixture: ComponentFixture<JournalComponent>;
  let http: HttpTestingController;
  let dateService: DateService;

  const url = (date: string) => `${environment.apiUrl}/journal/${date}`;
  const entry = (id: number, date: string, notes: string) => ({
    id,
    date,
    favoriteVerse: null,
    notes,
  });
  const query = <T extends HTMLElement>(selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<T>(selector);

  function goTo(date: string): void {
    dateService.setDate(date);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JournalComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    dateService = TestBed.inject(DateService);
    dateService.setDate(DAY_ONE);

    fixture = TestBed.createComponent(JournalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows the share button once a saved entry loads', () => {
    expect(query('.journal-share-btn')).toBeNull();

    http.expectOne(url(DAY_ONE)).flush(entry(1, DAY_ONE, 'first'));
    fixture.detectChanges();

    expect(query('.journal-share-btn')).not.toBeNull();
    expect(component.notes()).toBe('first');
  });

  it('allows saving a new entry when the day has none', () => {
    http.expectOne(url(DAY_ONE)).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    component.notes.set('new');
    component.saveJournal();

    const request = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/journal` });
    expect(request.request.body).toMatchObject({ date: DAY_ONE, notes: 'new' });
  });

  it('cancels the previous load when the date changes', () => {
    const firstLoad = http.expectOne(url(DAY_ONE));

    goTo(DAY_TWO);

    expect(firstLoad.cancelled).toBe(true);
    http.expectOne(url(DAY_TWO)).flush(entry(2, DAY_TWO, 'second'));
    fixture.detectChanges();
    expect(component.notes()).toBe('second');
  });

  it('clears the previous day, blocks saving, and can retry when a load fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    http.expectOne(url(DAY_ONE)).flush(entry(1, DAY_ONE, 'first'));
    fixture.detectChanges();

    goTo(DAY_TWO);
    http.expectOne(url(DAY_TWO)).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(component.notes()).toBe('');
    expect(query<HTMLTextAreaElement>('textarea')?.readOnly).toBe(true);

    component.notes.set('typed');
    component.saveJournal();
    http.verify();

    query<HTMLButtonElement>('.journal-error button')?.click();
    http.expectOne(url(DAY_TWO)).flush(entry(2, DAY_TWO, 'second'));
    fixture.detectChanges();

    expect(query('.journal-error')).toBeNull();
    expect(query<HTMLTextAreaElement>('textarea')?.readOnly).toBe(false);
    expect(component.notes()).toBe('second');
  });

  it('ignores a save that finishes after the date changes', () => {
    http.expectOne(url(DAY_ONE)).flush(entry(1, DAY_ONE, 'first'));
    fixture.detectChanges();
    component.saveJournal();
    const save = http.expectOne({ method: 'PUT', url: url(DAY_ONE) });

    goTo(DAY_TWO);
    http.expectOne(url(DAY_TWO)).flush(entry(2, DAY_TWO, 'second'));
    save.flush(entry(1, DAY_ONE, 'first'));
    fixture.detectChanges();

    expect(component.journal().id).toBe(2);
    expect(component.notes()).toBe('second');
  });
});
