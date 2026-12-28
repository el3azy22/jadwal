Pod::Spec.new do |s|
  s.name           = 'DayShare'
  s.version        = '1.0.0'
  s.summary        = 'Shares the day images together, with text for X'
  s.description    = 'Shares the day images together, with text for X'
  s.license        = 'MIT'
  s.author         = 'el3azy22'
  s.homepage       = 'https://el3azy.com/jadwal/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
