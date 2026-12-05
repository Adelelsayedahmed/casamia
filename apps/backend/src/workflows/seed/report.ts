/** What one seed run added. A second run on the same data adds nothing. */
export class SeedReport {
  readonly created: string[] = [];

  add(label: string): void {
    this.created.push(label);
  }
}
