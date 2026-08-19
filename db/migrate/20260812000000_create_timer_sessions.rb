class CreateTimerSessions < ActiveRecord::Migration[8.0]
  def change
    create_table :timer_sessions do |t|
      t.references :user, null: true, foreign_key: true
      t.integer :duration_minutes, null: false
      t.datetime :started_at, null: false
      t.datetime :ends_at, null: false
      t.string :status, null: false, default: "running"

      t.timestamps
    end
  end
end
