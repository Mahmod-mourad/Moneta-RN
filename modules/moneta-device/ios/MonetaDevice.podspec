Pod::Spec.new do |s|
  s.name           = 'MonetaDevice'
  s.version        = '1.0.0'
  s.summary        = 'Asks the phone whether a passcode is set'
  s.homepage       = 'https://github.com/Mahmod-mourad/Moneta-RN'
  s.license        = 'UNLICENSED'
  s.author         = 'Mahmoud Mourad'
  s.source         = { git: '' }
  s.platforms      = { ios: '16.4' }
  s.swift_version  = '5.9'
  s.static_framework = true
  s.frameworks     = 'LocalAuthentication'
  s.source_files   = '**/*.swift'
  s.dependency 'ExpoModulesCore'
end
