require "test_helper"

# The Sandclock home page is the product: a guest can pick a preset, start
# the hourglass, and (client-side) watch the sand fall and get notified.
# These request-level tests pin the server surface — presets, the timer
# markup, and the persisted run — while system tests cover the animation.
class SandclockHomeTest < ActionDispatch::IntegrationTest
  PASSWORD = "correct horse battery" # matches test/fixtures/users.yml

  def sign_in_as(user, password: PASSWORD)
    post user_session_path, params: { user: { email: user.email, password: password } }
  end

  test "home page renders the hourglass timer with three presets" do
    get root_path

    assert_response :success
    assert_select "h1", text: "Hourglass timer"
    assert_select "[data-controller=sandclock]", count: 1
    assert_select ".hourglass", count: 1
    assert_select "[data-sandclock-target=readout]"
    assert_select "button.sandclock__preset", count: 3

    TimerSession.presets.each do |minutes|
      assert_select "button.sandclock__preset[data-minutes='#{minutes}']", text: "#{minutes} min"
    end

    assert_select "button[data-sandclock-target=start]"
    assert_select "button[data-sandclock-target=reset]"
  end

  test "home page carries the hourglass presets into the Stimulus value" do
    get root_path

    assert_response :success
    assert_includes response.body, "data-sandclock-presets-value=\"[5,30,60]\""
  end

  test "home page renders the custom hourglass sand artwork" do
    get root_path

    assert_response :success
    assert_select ".hourglass__svg", count: 1
    assert_select "svg[viewBox='0 0 220 360']", count: 1
    assert_select "[data-sandclock-target=topSand]"
    assert_select "[data-sandclock-target=bottomSand]"
    assert_select "[data-sandclock-target=stream]"
  end

  test "a guest can start a run without an account" do
    assert_difference "TimerSession.count", 1 do
      post timers_path, params: { duration_minutes: 5 }, as: :json
    end

    assert_response :success
    run = TimerSession.order(:created_at).last
    assert_equal 5, run.duration_minutes
    assert_equal "running", run.status
    assert_nil run.user
    assert run.started_at.present?
    assert_equal run.started_at + 5.minutes, run.ends_at
  end

  test "every preset can be started" do
    TimerSession.presets.each do |minutes|
      assert_difference "TimerSession.count", 1 do
        post timers_path, params: { duration_minutes: minutes }, as: :json
      end

      assert_response :success
      assert_equal minutes, TimerSession.order(:created_at).last.duration_minutes
    end
  end

  test "a signed-in visitor's run is recorded to them" do
    sign_in_as(users(:confirmed))

    assert_difference "TimerSession.count", 1 do
      post timers_path, params: { duration_minutes: 30 }, as: :json
    end

    assert_response :success
    assert_equal users(:confirmed), TimerSession.order(:created_at).last.user
  end

  test "an unknown duration is refused" do
    assert_no_difference "TimerSession.count" do
      post timers_path, params: { duration_minutes: 12 }
    end

    assert_redirected_to root_path
    assert_match(/5, 30, or 60/, flash[:alert])
  end
end
