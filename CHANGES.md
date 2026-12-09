# request-converter change log

## 9.6.8 (2026-12-09)
* Add the Go exporter ([#170](https://github.com/elastic/request-converter/pull/170))
* Fix Go exporter bugs found by the Go integration tests ([#171](https://github.com/elastic/request-converter/pull/171))
* Build all Go integration examples into one binary ([#173](https://github.com/elastic/request-converter/pull/173))

## 9.6.7 (2026-12-03)
* Map CLI unsupported endpoint errors ([#152](https://github.com/elastic/request-converter/pull/152))

## 9.6.6 (2026-12-01)
* Take UnsupportedEndpointError.api from the request ([#151](https://github.com/elastic/request-converter/pull/151))

## 9.6.5 (2026-12-01)
* Add the CLI exporter ([#147](https://github.com/elastic/request-converter/pull/147))

## 9.6.4 (2026-12-01)
* Restore the schema shipped in 9.6.2

## 9.6.3 (2026-12-01)
* Raise UnsupportedEndpointError when an exporter reports the code ([#150](https://github.com/elastic/request-converter/pull/150))
* Update schema for 9.6

## 9.6.2 (2026-12-01)
* Update schema for 9.6 ([#148](https://github.com/elastic/request-converter/pull/148))

## 9.6.1 (2026-11-05)
* Pin the C# bundle peer dependency to 9.6
* Update schema for 9.6

## 9.6.0 (2026-08-28)
* Pass helpers to templates at render time instead of registering them globally ([#120](https://github.com/elastic/request-converter/pull/120))
* Automate elasticsearch-specification bumps on converter publish ([#116](https://github.com/elastic/request-converter/pull/116))
* Publish older-branch releases with a per-branch dist-tag ([#112](https://github.com/elastic/request-converter/pull/112))
* Pin the C# bundle peer dependency to the latest dist-tag ([#111](https://github.com/elastic/request-converter/pull/111))
* Add C# exporter backed by the .NET WASM converter ([#107](https://github.com/elastic/request-converter/pull/107))
* Update schema for 9.6

## 9.2.1 (2025-11-12)
* Write correctly formatted ndjson bodies in the curl exporter ([#99](https://github.com/elastic/request-converter/pull/99))
* Fix CLI's `--elasticsearch-url` option ([#98](https://github.com/elastic/request-converter/pull/98))

## 9.2.0 (2025-09-19)
* Update schema for 9.2 ([#95](https://github.com/elastic/request-converter/pull/95))
* Python: Handle body properties with dashes or dots ([#94](https://github.com/elastic/request-converter/pull/94))
* PHP: escape dollar variables ([#88](https://github.com/elastic/request-converter/pull/88))

## 9.1.3 (2025-11-12)
* Write correctly formatted ndjson bodies in the curl exporter ([#99](https://github.com/elastic/request-converter/pull/99))
* Fix CLI's `--elasticsearch-url` option ([#98](https://github.com/elastic/request-converter/pull/98))
* PHP: escape dollar variables ([#88](https://github.com/elastic/request-converter/pull/88))

## 9.1.2 (2025-07-11)
* Remove outdated URL patch in console parser ([#86](https://github.com/elastic/request-converter/pull/86))

## 9.1.1 (2025-06-13)
* Use environment variable for ES host by default in curl exporter ([#85](https://github.com/elastic/request-converter/pull/85))
* Update schema for 9.1

## 9.1.0 (2025-05-28)
* PHP and Ruby support ([#83](https://github.com/elastic/request-converter/pull/83))

## 9.0.2 (2025-11-12)
* Write correctly formatted ndjson bodies in the curl exporter ([#99](https://github.com/elastic/request-converter/pull/99))

## 9.0.1 (2025-04-04)
* Updated schema for 9.0

## 9.0.0 (2025-02-24)
* Update schema for 9.0

## 8.19.0 (2025-11-12)
* Write correctly formatted ndjson bodies in the curl exporter ([#99](https://github.com/elastic/request-converter/pull/99))
* Fix CLI's `--elasticsearch-url` option ([#98](https://github.com/elastic/request-converter/pull/98))
* Python: Handle body properties with dashes or dots ([#94](https://github.com/elastic/request-converter/pull/94))
* PHP: escape dollar variables ([#88](https://github.com/elastic/request-converter/pull/88))
* PHP and Ruby support ([#83](https://github.com/elastic/request-converter/pull/83))

## 8.18.0 (2025-02-24)
* Support for externally hosted exporters ([#69](https://github.com/elastic/request-converter/pull/69))
* Update schema for 8.18

## 8.17.0 (2024-12-04)
* Parse {placeholders} in request URLs ([#64](https://github.com/elastic/request-converter/pull/64))
* Support trailing commas in requests ([#74](https://github.com/elastic/request-converter/pull/74))
* Support Kibana URLs in the curl exporter (Fixes #71) ([#72](https://github.com/elastic/request-converter/pull/72))
* Include source in parsed request ([#67](https://github.com/elastic/request-converter/pull/67))
* Separate initialize functions per language ([#76](https://github.com/elastic/request-converter/pull/76))
* Update schema for 8.17

## 8.16.0 (2024-10-14)
* Update schema for 8.16

## 8.15.4 (2024-08-26)
* Add support for the Connector API

## 8.15.3 (2024-08-13)
* Downgrade prettier to avoid dynamic imports ([#58](https://github.com/elastic/request-converter/pull/58))

## 8.15.2 (2024-08-07)
* Export the `listFormats()` function ([#47](https://github.com/elastic/request-converter/pull/47))
* Friendly error when invalid export format is requested ([#48](https://github.com/elastic/request-converter/pull/48))
* Treat bodies as of type 'value' when not described in schema ([#49](https://github.com/elastic/request-converter/pull/49))
* Ensure undefined bodies are encoded as null ([#53](https://github.com/elastic/request-converter/pull/53))

## 8.15.1 (2024-08-02)
* JavaScript support ([#44](https://github.com/elastic/request-converter/pull/44))

## 8.15.0 (2024-07-08)
* Update the 8.15 schema ([#32](https://github.com/elastic/request-converter/pull/32))

## 8.14.3 (2024-07-05)
* Better handling of boolean arguments in query string for Python ([#16](https://github.com/elastic/request-converter/pull/16))

## 8.14.2 (2024-06-21)

* Updated schema to latest version

## 8.14.1 (2024-06-21)

* Various fixes and improvements

## 8.14.0 (2024-06-11)

* Initial release









