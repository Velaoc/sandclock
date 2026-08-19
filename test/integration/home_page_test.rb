require "test_helper"

# The Sandclock home page is the product surface: the hourglass timer is
# root for everyone, guests and signed-in visitors alike. These tests pin
# the public shell (skip link, main region, footer legal links) alongside
# the timer itself.
class HomePageTest < ActionDispatch::IntegrationTest
  setup do
    @foundation = Rails.configuration.x.foundation
    @storefront_flag = %w[storefront enabled].join("_").to_sym
    @previous_storefront = @foundation[@storefront_flag]
    @foundation[@storefront_flag] = false
    Rails.application.reload_routes!
  end

  teardown do
    @foundation[@storefront_flag] = @previous_storefront if @storefront_flag
    Rails.application.reload_routes!
  end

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

  test "home page reflects storefront module availability" do
    get root_path
    assert_response :success

    if Foundation.module_available?("storefront")
      assert_select "[data-module=storefront]", count: 1
    else
      assert_select "[data-module=storefront]", count: 0
    end

    with_stubbed_singleton_method(Foundation, :module_available?, lambda { |name, root: Rails.root|
      return false if name.to_s == "storefront"

      Foundation::Modules.available?(name, root: root)
    }) do
      get root_path
      assert_response :success
      assert_select "[data-module=storefront]", count: 0
      assert_select "[data-controller=sandclock]", count: 1
    end
  end

  test "home page reflects crm module availability" do
    get root_path
    assert_response :success

    if Foundation.module_available?("crm")
      assert_select "[data-module=crm]", count: 1
    else
      assert_select "[data-module=crm]", count: 0
    end

    with_stubbed_singleton_method(Foundation, :module_available?, lambda { |name, root: Rails.root|
      return false if name.to_s == "crm"

      Foundation::Modules.available?(name, root: root)
    }) do
      get root_path
      assert_response :success
      assert_select "[data-module=crm]", count: 0
      assert_select "[data-controller=sandclock]", count: 1
    end
  end

  test "home page hides both optional modules when neither is available" do
    with_stubbed_singleton_method(Foundation, :module_available?, lambda { |*|
      false
    }) do
      get root_path
      assert_response :success
      assert_select "[data-module=storefront]", count: 0
      assert_select "[data-module=crm]", count: 0
      assert_select "[data-controller=sandclock]", count: 1
      assert_select "button.sandclock__preset", count: TimerSession.presets.size
    end
  end
end
