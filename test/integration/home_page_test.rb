require "test_helper"

# The Sandclock home page is the product surface: the hourglass timer is
# root for everyone, guests and signed-in visitors alike. These tests pin
# the public shell (skip link, main region, footer legal links) alongside
# the timer itself.
class HomePageTest < ActionDispatch::IntegrationTest
  test "home page renders the hourglass timer in the public shell" do
    get root_path

    assert_response :success
    assert_select "main#main-content"
    assert_select "a.md-skip-link[href='#main-content']"
    assert_select "h1", text: "Hourglass timer"
    assert_select "[data-controller=sandclock]", count: 1
    assert_select "button.sandclock__preset", count: TimerSession.presets.size
    assert_select "footer a[href='#{legal_terms_path}']", minimum: 1
    assert_select "footer a[href='#{legal_privacy_path}']", minimum: 1
  end

  test "home page carries no sign-in, sign-up, pricing, or billing links" do
    get root_path

    assert_response :success
    assert_select "a[href='#{new_user_session_path}']", count: 0
    assert_select "a[href='#{new_user_registration_path}']", count: 0
    assert_select "a[href='/pricing']", count: 0
    assert_select "a[href='/billing']", count: 0
    assert_select "nav.md-navigation", count: 0
  end

  test "home page renders the hourglass glass artwork" do
    get root_path

    assert_response :success
    assert_select ".hourglass", count: 1
    assert_select ".hourglass__svg", count: 1
    assert_select "[data-sandclock-target=topSand]"
    assert_select "[data-sandclock-target=bottomSand]"
    assert_select "[data-sandclock-target=stream]"
  end
end
