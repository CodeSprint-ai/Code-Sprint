import { MigrationInterface, QueryRunner } from 'typeorm';

// Additive: one bounded aggregate record per supported provider. Existing app
// records, auth tables and data are not read or changed.
export class AddAnalyticsSocialSnapshots1794860002000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE IF NOT EXISTS analytics_social_snapshots (
      provider varchar(16) PRIMARY KEY CHECK (provider IN ('linkedin','github','facebook','instagram','youtube','gsc')),
      observed_on date NOT NULL,
      period_kind varchar(16) NOT NULL CHECK (period_kind IN ('exact','last_14_days','last_30_days','unknown')),
      period_start date, period_end date,
      metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics)='object' AND octet_length(metrics::text)<=4096),
      demographics_status varchar(16) NOT NULL CHECK (demographics_status IN ('unknown','withheld','available')),
      demographics jsonb NOT NULL CHECK (jsonb_typeof(demographics)='array' AND octet_length(demographics::text)<=4096),
      method varchar(8) NOT NULL CHECK (method IN ('manual','api')),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (
        (period_kind='exact' AND period_start IS NOT NULL AND period_end IS NOT NULL
          AND period_start<=period_end AND period_end<=observed_on)
        OR (period_kind<>'exact' AND period_start IS NULL AND period_end IS NULL)
      )
    )`);
  }

  async down(_runner: QueryRunner): Promise<void> {
    // A code rollback is compatible with this extra table. Do not destroy
    // manually imported analytics snapshots through a migration revert.
    throw new Error('Social snapshots retained: roll back app code without dropping the analytics table.');
  }
}
