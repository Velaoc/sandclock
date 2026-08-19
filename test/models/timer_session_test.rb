require "test_helper"

class TimerSessionTest < ActiveSupport::TestCase
  test "durations are the three presets" do
    assert_equal [ 5, 30, 60 ], TimerSession::DURATIONS_MINUTES
    assert_equal [ 5, 30, 60 ], TimerSession.presets
  end

  test "a run records duration, window, and running status" do
    user = users(:confirmed)
    started = Time.current
    run = TimerSession.new(
      user: user,
      duration_minutes: 30,
      started_at: started,
      ends_at: started + 30.minutes,
      status: "running"
    )

    assert run.valid?
    assert run.save
    assert_equal "running", run.status
    assert_in_delta (started + 30.minutes).to_f, run.ends_at.to_f, 1.0
    assert_equal run.started_at + 30.minutes, run.ends_at
  end

  test "guests can start a run without an owner" do
    run = TimerSession.new(
      duration_minutes: 5,
      started_at: Time.current,
      ends_at: Time.current + 5.minutes,
      status: "running"
    )

    assert run.valid?
    assert_nil run.user
  end

  test "duration must be one of the presets" do
    run = TimerSession.new(
      duration_minutes: 12,
      started_at: Time.current,
      ends_at: Time.current + 12.minutes,
      status: "running"
    )

    assert_not run.valid?
    assert_includes run.errors[:duration_minutes], "is not included in the list"
  end

  test "status must be running or finished" do
    run = TimerSession.new(
      duration_minutes: 5,
      started_at: Time.current,
      ends_at: Time.current + 5.minutes,
      status: "paused"
    )

    assert_not run.valid?
    assert_includes run.errors[:status], "is not included in the list"
  end
end
