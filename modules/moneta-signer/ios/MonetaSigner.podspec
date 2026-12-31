Pod::Spec.new do |s|
  s.name           = 'MonetaSigner'
  s.version        = '1.0.0'
  s.summary        = 'A key that signs one transfer each time its owner shows a face or a finger'
  s.homepage       = 'https://github.com/Mahmod-mourad/Moneta-RN'
  s.license        = 'UNLICENSED'
  s.author         = 'Mahmoud Mourad'
  s.source         = { git: '' }
  s.platforms      = { ios: '16.4' }
  s.swift_version  = '5.9'
  s.static_framework = true
  s.frameworks     = 'CryptoKit', 'LocalAuthentication', 'Security'
  s.source_files   = '**/*.swift'
  s.dependency 'ExpoModulesCore'
end
