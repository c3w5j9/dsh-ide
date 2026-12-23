// GENERATED FILE - edit src/06b-language.js, then run `npm run build`.
// Runs the pure language tokenizer off the renderer main thread.
(function () {
  'use strict';
    /* ------------------------------------------------------- language service */
    // A small, dependency-free language layer shared by the three consumers of
    // source text: the React preview, the imperative edit rows and go-to-definition.
    // It is deliberately a lexer + declaration recogniser rather than a full
    // parser: every line is tokenised with whole-document state (block comments,
    // multi-line strings, template literals), identifiers receive a semantic
    // class (function / variable / parameter / type / property / builtin), and
    // declaration sites are kept so a click on a use can find its definition.
    // >>> testable:language

    function hlWords(source) {
      return new Set(String(source || '').trim().split(/\s+/).filter(Boolean))
    }

    const HL_EXT_LANG = {
      js: 'js', mjs: 'js', cjs: 'js', jsx: 'js',
      ts: 'ts', tsx: 'ts', mts: 'ts', cts: 'ts',
      py: 'python', pyw: 'python', pyi: 'python',
      java: 'java', kt: 'kotlin', kts: 'kotlin',
      c: 'c', 'h': 'c', cc: 'cpp', cpp: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp',
      cs: 'csharp',
      go: 'go', rs: 'rust', rb: 'ruby', php: 'php',
      swift: 'swift', dart: 'dart', lua: 'lua',
      sh: 'shell', bash: 'shell', zsh: 'shell', ksh: 'shell',
      ps1: 'powershell', psm1: 'powershell', psd1: 'powershell',
      sql: 'sql',
      html: 'html', htm: 'html', xhtml: 'html', xml: 'xml', svg: 'xml', xsd: 'xml', xsl: 'xml', plist: 'xml', vue: 'html', svelte: 'html',
      css: 'css', scss: 'scss', less: 'less',
      json: 'json', jsonc: 'json', json5: 'json',
      yml: 'yaml', yaml: 'yaml', toml: 'toml',
      md: 'markdown', markdown: 'markdown', mdx: 'markdown',
      txt: 'plain', log: 'plain', ini: 'ini', cfg: 'ini', conf: 'ini', properties: 'ini',
    }

    function languageOfPath(path) {
      const value = String(path || '')
      const base = (value.split(/[\\/]/).pop() || '').toLowerCase()
      if (!base) return 'plain'
      const dot = base.lastIndexOf('.')
      const ext = dot > 0 ? base.slice(dot + 1) : ''
      if (ext && HL_EXT_LANG[ext]) return HL_EXT_LANG[ext]
      if (base === 'dockerfile' || base.startsWith('dockerfile.')) return 'shell'
      if (base === 'makefile' || base === 'gnumakefile' || base === 'cmakelists.txt') return 'shell'
      return 'plain'
    }

    // ------------------------------------------------------------- word tables
    const HL_KW_JS = hlWords(`
      break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in infer instanceof interface is keyof let namespace new of override private protected public readonly require return satisfies set static super switch this throw try type typeof var void while with yield async await as abstract declare module asserts
    `)
    const HL_CONST_JS = hlWords('true false null undefined NaN Infinity')
    const HL_TYPE_JS = hlWords(`
      string number boolean any unknown never object bigint symbol void Array ReadonlyArray Record Partial Required Pick Omit Exclude Extract NonNullable Promise Map WeakMap Set WeakSet Date RegExp Error URL File Blob Uint8Array Int32Array Float64Array
    `)
    const HL_BUILTIN_JS = hlWords(`
      console window document globalThis global process module exports Math JSON Object Function Boolean String Number Symbol BigInt Reflect Proxy Error TypeError RangeError SyntaxError ReferenceError EvalError URIError AggregateError Intl WebAssembly
      parseInt parseFloat isNaN isFinite decodeURI decodeURIComponent encodeURI encodeURIComponent
      setTimeout clearTimeout setInterval clearInterval queueMicrotask requestAnimationFrame cancelAnimationFrame structuredClone
      fetch localStorage sessionStorage navigator crypto performance URL URLSearchParams TextEncoder TextDecoder AbortController AbortSignal Event EventTarget CustomEvent MutationObserver ResizeObserver IntersectionObserver
    `)

    const HL_KW_PY = hlWords(`
      and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case
    `)
    const HL_CONST_PY = hlWords('True False None NotImplemented Ellipsis __name__ __file__ __doc__')
    const HL_BUILTIN_PY = hlWords(`
      abs aiter all anext any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip __import__
      Exception BaseException ValueError TypeError KeyError IndexError NameError AttributeError RuntimeError StopIteration ZeroDivisionError OSError IOError FileNotFoundError ImportError ModuleNotFoundError NotImplementedError KeyboardInterrupt SystemExit
    `)

    const HL_KW_JAVA = hlWords(`
      abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package private protected public return static strictfp super switch synchronized this throw throws transient try var volatile while yield record sealed permits non-sealed
    `)
    const HL_TYPE_JAVA = hlWords(`
      boolean byte char short int long float double void String Integer Long Double Float Boolean Character Byte Short Math Object System Exception RuntimeException Thread Runnable
      List Map Set ArrayList HashMap HashSet LinkedList TreeMap Optional Stream Arrays Collections Objects StringBuilder StringBuffer
    `)

    const HL_KW_C = hlWords(`
      auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Alignas _Alignof _Atomic _Generic _Imaginary _Noreturn _Static_assert _Thread_local
    `)
    const HL_TYPE_C = hlWords(`
      char short int long float double void signed unsigned _Bool _Complex size_t ssize_t ptrdiff_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t FILE wchar_t bool
    `)
    const HL_BUILTIN_C = hlWords(`
      printf fprintf sprintf snprintf scanf sscanf malloc calloc realloc free memcpy memmove memset memcmp strlen strcpy strncpy strcmp strncmp fopen fclose fread fwrite puts putchar getchar exit abort assert
    `)
    const HL_CONST_C = hlWords('NULL true false')

    const HL_KW_CPP = new Set([
      ...HL_KW_C,
      ...hlWords(`alignas alignof and and_eq asm bitand bitor bool catch char8_t char16_t char32_t class compl concept consteval constexpr constinit const_cast co_await co_return co_yield decltype delete dynamic_cast explicit export false friend mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw true try typeid typename using virtual wchar_t xor xor_eq final override`),
    ])
    const HL_TYPE_CPP = new Set([
      ...HL_TYPE_C,
      ...hlWords(`string wstring vector map unordered_map set unordered_set list deque array queue stack pair tuple shared_ptr unique_ptr weak_ptr optional variant any function iostream ostream istream stringstream`),
    ])
    const HL_BUILTIN_CPP = new Set([
      ...HL_BUILTIN_C,
      ...hlWords(`std cout cin cerr clog endl getline make_pair make_shared make_unique move forward swap sort find max min accumulate`),
    ])

    const HL_KW_CS = hlWords(`
      abstract as base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach goto if implicit in interface internal is lock namespace new operator out override params private protected public readonly ref return sealed sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using virtual volatile while async await record init required partial where get set value yield nameof when var dynamic
    `)
    const HL_TYPE_CS = hlWords(`
      bool byte char decimal double float int long object sbyte short string uint ulong ushort void IntPtr Task List Dictionary HashSet IEnumerable IEnumerator Nullable DateTime TimeSpan Guid Console Math Exception ArgumentException InvalidOperationException
    `)
    const HL_CONST_CS = hlWords('true false null')

    const HL_KW_KOTLIN = hlWords(`
      as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while by catch constructor delegate dynamic field file finally get import init param property receiver set setparam where actual abstract annotation companion const crossinline data enum expect external final infix inline inner internal lateinit noinline open operator out override private protected public reified sealed suspend tailrec vararg
    `)
    const HL_TYPE_KOTLIN = hlWords(`Int Long Short Byte Double Float Boolean Char String Unit Any Nothing Array List MutableList Map MutableMap Set MutableSet Sequence Pair Triple Result`)
    const HL_BUILTIN_KOTLIN = hlWords('println print readLine listOf mutableListOf mapOf setOf arrayOf require check error TODO')

    const HL_KW_SWIFT = hlWords(`
      associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private protocol public rethrows static struct subscript typealias var break case continue default defer do else fallthrough for guard if in repeat return throw switch where while as catch is super self Self
    `)
    const HL_CONST_SWIFT = hlWords('true false nil')
    const HL_TYPE_SWIFT = hlWords(`Int UInt Int8 Int16 Int32 Int64 Double Float Bool Character String Array Dictionary Set Optional Void Any AnyObject Result Error`)
    const HL_BUILTIN_SWIFT = hlWords('print debugPrint dump fatalError min max abs zip map filter reduce stride')

    const HL_KW_DART = hlWords(`
      abstract as assert async await break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for Function get hide if implements import in interface is late library mixin new null on operator part required rethrow return set show static super switch sync this throw true try typedef var void while with yield
    `)
    const HL_TYPE_DART = hlWords(`int double num bool String List Map Set Object Future Stream Iterable Duration DateTime RegExp Uri Symbol Type Null Never`)
    const HL_BUILTIN_DART = hlWords('print stdout stdin sqrt max min parse tryParse toString')

    const HL_KW_PHP = hlWords(`
      abstract and array as break callable case catch class clone const continue declare default die do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield
    `)
    const HL_TYPE_PHP = hlWords(`int integer float string bool boolean array object callable iterable mixed void null false true self parent static Closure Generator Exception Throwable Error Exception RuntimeException InvalidArgumentException`)

    const HL_KW_GO = hlWords(`
      break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var
    `)
    const HL_TYPE_GO = hlWords(`bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable`)
    const HL_BUILTIN_GO = hlWords(`append cap close complex copy delete imag len make new panic print println real recover clear min max`)
    const HL_CONST_GO = hlWords('true false nil iota')

    const HL_KW_RUST = hlWords(`
      as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while abstract become box do final macro override priv typeof unsized virtual yield try union
    `)
    const HL_TYPE_RUST = hlWords(`
      i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Rc Arc RefCell Cell HashMap HashSet BTreeMap BTreeSet VecDeque Cow Path PathBuf OsString OsStr CString CStr Ordering Duration Instant Iterator IntoIterator From Into AsRef AsMut Default Clone Copy Debug Display Error Send Sync Sized
    `)
    const HL_BUILTIN_RUST = hlWords(`
      println print eprintln eprint format format_args vec panic assert assert_eq assert_ne debug_assert debug_assert_eq todo unimplemented unreachable unreachable_unchecked matches write writeln cfg derive allow warn deny test cold inline
    `)
    const HL_CONST_RUST = hlWords('true false None Some Ok Err')

    const HL_KW_RUBY = hlWords(`
      BEGIN END alias and begin break case class def defined do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield require require_relative include extend prepend attr_accessor attr_reader attr_writer private protected public
    `)
    const HL_CONST_RUBY = hlWords('true false nil')
    const HL_BUILTIN_RUBY = hlWords('puts print p pp raise loop lambda proc gets rand sleep format sprintf Integer Float String Array Hash')

    const HL_KW_LUA = hlWords(`
      and break do else elseif end false for function goto if in local nil not or repeat return then true until while
    `)
    const HL_BUILTIN_LUA = hlWords('print pairs ipairs next type tostring tonumber table string math io os pcall xpcall require select unpack rawset rawget setmetatable getmetatable error assert load tonumber')

    const HL_KW_SHELL = hlWords(`
      if then else elif fi for while until do done case esac in function select time coproc return exit break continue local export readonly declare typeset unset shift eval exec source trap set alias unalias
    `)
    const HL_BUILTIN_SHELL = hlWords('echo printf read cd pwd test true false export env bash sh cat grep sed awk find xargs mkdir rm cp mv touch chmod chown curl wget git node npm pnpm python python3 pip sudo kill ps sleep head tail sort uniq wc cut tr xdg-open start')

    const HL_KW_PS = hlWords(`
      if else elseif switch for foreach while do until break continue return function filter workflow param begin process end try catch finally throw trap exit in class enum using namespace hidden static data default
    `)
    const HL_BUILTIN_PS = hlWords('write-host write-output write-error get-childitem get-content set-content get-item get-process get-location set-location new-item remove-item copy-item move-item test-path select-object where-object foreach-object sort-object measure-object convertto-json convertfrom-json invoke-webrequest')

    const HL_KW_SQL = hlWords(`
      select from where insert update delete create alter drop truncate table view index trigger procedure function database schema into values set join inner left right full outer cross on using group by having order asc desc limit offset union all distinct as and or not null is in like glob between exists case when then else end begin commit rollback transaction primary key foreign references unique check default constraint auto_increment cascade restrict if replace temporary recursive over partition returning declare cursor open fetch close loop while for each row before after instead of exec execute call grant revoke alter column add modify rename to with
    `)
    const HL_TYPE_SQL = hlWords(`
      int integer bigint smallint tinyint decimal numeric float real double precision char varchar nvarchar text nchar binary varbinary blob date time datetime timestamp interval boolean bool bit json jsonb uuid serial bigserial money
    `)
    const HL_BUILTIN_SQL = hlWords(`
      count sum avg min max coalesce isnull ifnull nullif cast convert round floor ceil ceiling abs lower upper trim ltrim rtrim length char_length substring substr replace concat now current_date current_time current_timestamp dateadd datediff year month day hour minute second row_number rank dense_rank lead lag first_value last_value
    `)
    const HL_CONST_SQL = hlWords('true false null')

    const HL_CONST_CSS = hlWords('none block inline flex grid absolute relative fixed sticky static hidden visible inherit initial unset auto important')

    const HL_KW_YAML = hlWords('true false null yes no on off y n')

    // ---------------------------------------------------------- language specs
    // family selects the semantic annotator; the remaining fields drive the
    // stateful lexer.
    const HL_SPECS = {
      js: {
        family: 'js', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        decorator: true, regex: true, keywords: HL_KW_JS, constants: HL_CONST_JS, types: HL_TYPE_JS,
        builtins: HL_BUILTIN_JS, upperIsType: true, jsx: true,
      },
      ts: {
        family: 'js', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        decorator: true, regex: true, keywords: HL_KW_JS, constants: HL_CONST_JS, types: HL_TYPE_JS,
        builtins: HL_BUILTIN_JS, upperIsType: true, typescript: true, jsx: true,
      },
      python: {
        family: 'python', line: ['#'], block: [], quotes: "'\"", triple: true, prefixStrings: true,
        decorator: true, keywords: HL_KW_PY, constants: HL_CONST_PY, types: new Set(), builtins: HL_BUILTIN_PY,
        upperIsType: true, allCapsConst: false,
      },
      java: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true,
        keywords: HL_KW_JAVA, constants: hlWords('true false null'), types: HL_TYPE_JAVA, builtins: new Set(),
        upperIsType: true, colonParams: false, lang: 'java',
      },
      c: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true,
        keywords: HL_KW_C, constants: HL_CONST_C, types: HL_TYPE_C, builtins: HL_BUILTIN_C,
        upperIsType: true, colonParams: false, lang: 'c',
      },
      cpp: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true,
        keywords: HL_KW_CPP, constants: HL_CONST_C, types: HL_TYPE_CPP, builtins: HL_BUILTIN_CPP,
        upperIsType: true, colonParams: false, lang: 'cpp', rawStrings: true,
      },
      csharp: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", preprocessor: true, decorator: false,
        keywords: HL_KW_CS, constants: HL_CONST_CS, types: HL_TYPE_CS, builtins: HL_TYPE_CS,
        upperIsType: true, colonParams: false, lang: 'csharp', verbatimStrings: true,
      },
      kotlin: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", triple: true, multilineQuotes: '"',
        keywords: HL_KW_KOTLIN, constants: hlWords('true false null'), types: HL_TYPE_KOTLIN, builtins: HL_BUILTIN_KOTLIN,
        upperIsType: true, colonParams: true, lang: 'kotlin', declKw: true,
      },
      swift: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: '"', triple: true, multilineQuotes: '"',
        keywords: HL_KW_SWIFT, constants: HL_CONST_SWIFT, types: HL_TYPE_SWIFT, builtins: HL_BUILTIN_SWIFT,
        upperIsType: true, colonParams: true, lang: 'swift', declKw: true,
      },
      dart: {
        family: 'c', line: ['//'], block: [['/*', '*/']], quotes: "'\"", triple: true, multilineQuotes: "'\"",
        keywords: HL_KW_DART, constants: hlWords('true false null'), types: HL_TYPE_DART, builtins: HL_BUILTIN_DART,
        upperIsType: true, colonParams: false, lang: 'dart', declKw: true,
      },
      php: {
        family: 'c', line: ['//', '#'], block: [['/*', '*/']], quotes: "'\"", multilineQuotes: '', decorator: false,
        keywords: HL_KW_PHP, constants: hlWords('true false null TRUE FALSE NULL'), types: HL_TYPE_PHP, builtins: hlWords('echo print isset unset empty count strlen array_map array_filter array_keys in_array explode implode sprintf printf'),
        upperIsType: false, colonParams: false, lang: 'php',
      },
      go: {
        family: 'go', line: ['//'], block: [['/*', '*/']], quotes: "'\"`", multilineQuotes: '`',
        keywords: HL_KW_GO, constants: HL_CONST_GO, types: HL_TYPE_GO, builtins: HL_BUILTIN_GO,
        upperIsType: false,
      },
      rust: {
        family: 'rust', line: ['//'], block: [['/*', '*/']], quotes: '"', multilineQuotes: '',
        keywords: HL_KW_RUST, constants: HL_CONST_RUST, types: HL_TYPE_RUST, builtins: HL_BUILTIN_RUST,
        upperIsType: true, lifetimes: true,
      },
      ruby: {
        family: 'ruby', line: ['#'], block: [['=begin', '=end']], quotes: "'\"`", multilineQuotes: '',
        keywords: HL_KW_RUBY, constants: HL_CONST_RUBY, types: new Set(), builtins: HL_BUILTIN_RUBY,
        upperIsType: true, allCapsConst: false, rubyVars: true, regex: true,
      },
      lua: {
        family: 'lua', line: ['--'], block: [['--[[', ']]']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_LUA, constants: hlWords('true false nil'), types: new Set(), builtins: HL_BUILTIN_LUA,
        upperIsType: false,
      },
      shell: {
        family: 'shell', line: ['#'], block: [], quotes: "'\"`", multilineQuotes: '"',
        keywords: HL_KW_SHELL, constants: hlWords('true false'), types: new Set(), builtins: HL_BUILTIN_SHELL,
        upperIsType: false, shellVars: true, defaultPlain: true,
      },
      powershell: {
        family: 'powershell', line: ['#'], block: [['<#', '#>']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_PS, constants: hlWords('true false null $true $false $null'), types: new Set(), builtins: HL_BUILTIN_PS,
        upperIsType: false, ignoreCase: true, shellVars: true, hyphenIdents: true, defaultPlain: true,
      },
      sql: {
        family: 'sql', line: ['--'], block: [['/*', '*/']], quotes: "'\"", multilineQuotes: '',
        keywords: HL_KW_SQL, constants: HL_CONST_SQL, types: HL_TYPE_SQL, builtins: HL_BUILTIN_SQL,
        upperIsType: false, ignoreCase: true, sqlStrings: true, defaultPlain: true,
      },
      css: {
        family: 'css', line: [], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: false, defaultPlain: true, hyphenIdents: true,
      },
      scss: {
        family: 'css', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: true, defaultPlain: true, hyphenIdents: true,
      },
      less: {
        family: 'css', line: ['//'], block: [['/*', '*/']], quotes: "'\"", decorator: true, hashColor: true,
        keywords: new Set(), constants: HL_CONST_CSS, types: new Set(), builtins: new Set(),
        upperIsType: false, cssVars: false, defaultPlain: true, hyphenIdents: true,
      },
      json: {
        family: 'json', line: ['//'], block: [['/*', '*/']], quotes: '"',
        keywords: new Set(), constants: hlWords('true false null'), types: new Set(), builtins: new Set(),
        upperIsType: false, jsonKeys: true, defaultPlain: true,
      },
      yaml: {
        family: 'yaml', line: ['#'], block: [], quotes: "'\"",
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, yamlKeys: true, defaultPlain: true, hyphenIdents: true, ignoreCase: true,
      },
      toml: {
        family: 'toml', line: ['#'], block: [], quotes: "'\"", triple: true, multilineQuotes: '',
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, tomlKeys: true, defaultPlain: true, hyphenIdents: true,
      },
      ini: {
        family: 'ini', line: [';', '#'], block: [], quotes: "'\"",
        keywords: new Set(), constants: HL_KW_YAML, types: new Set(), builtins: new Set(),
        upperIsType: false, iniKeys: true, defaultPlain: true, hyphenIdents: true, ignoreCase: true,
      },
      html: {
        family: 'markup', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false,
      },
      xml: {
        family: 'markup', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false,
      },
      markdown: {
        family: 'markdown', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false, defaultPlain: true,
      },
      plain: {
        family: 'plain', line: [], block: [], quotes: '',
        keywords: new Set(), constants: new Set(), types: new Set(), builtins: new Set(), upperIsType: false, defaultPlain: true,
      },
    }

    // ------------------------------------------------------------------ lexer
    const HL_NUMBER_RE = /(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?[\d_]+)?|\.\d[\d_]*(?:[eE][+-]?[\d_]+)?)(?:[uUlLfFdDnN]+)?/y
    const HL_HEX_COLOR_RE = /#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])/y
    const HL_PY_PREFIX_RE = /(?:[rRbBuUfF]{1,2})?(?:"""|'''|"|')/y
    const HL_RUST_LIFETIME_RE = /'[A-Za-z_][A-Za-z0-9_]*(?!')/y

    function hlIsIdentStart(code) {
      return (
        (code >= 65 && code <= 90) ||
        (code >= 97 && code <= 122) ||
        code === 95 || code === 36 ||
        (code >= 0x00c0 && code <= 0x02af) ||
        (code >= 0x0370 && code <= 0x1fff) ||
        (code >= 0x3040 && code <= 0x9fff) ||
        (code >= 0xac00 && code <= 0xd7af)
      )
    }

    function hlIsIdentPart(code) {
      return hlIsIdentStart(code) || (code >= 48 && code <= 57)
    }

    // Reads from the opening delimiter index, returns the index just past the
    // closing delimiter. `quote` is one char, or three for Python-style triple
    // quotes. Backslash escapes work for every language; doubled quote escapes
    // cover SQL's '' and TOML's "".
    function hlReadQuoted(text, at, quote, options) {
      const n = text.length
      const qlen = quote.length
      let i = at + qlen
      const multiline = Boolean(options && options.multiline)
      const escapes = !(options && options.raw)
      while (i < n) {
        const ch = text[i]
        if (escapes && ch === '\\') {
          i += 2
          continue
        }
        if (text.startsWith(quote, i)) {
          if (options && options.doubled && text.startsWith(quote + quote, i)) {
            i += qlen * 2
            continue
          }
          return i + qlen
        }
        if (ch === '\n' && !multiline) return i
        i += 1
      }
      return n
    }

    function hlLexCode(text, spec) {
      const tokens = []
      const n = text.length
      const push = (type, start, end, cls) => {
        if (end > start) tokens.push({ type, start, end, text: text.slice(start, end), cls: cls || null })
      }
      const lineComments = spec.line || []
      const blocks = spec.block || []
      const quoteChars = spec.quotes || ''
      const multilineQuotes = spec.multilineQuotes || ''
      let i = 0
      let lineStart = true
      const atLineStart = (pos) => {
        let j = pos - 1
        while (j >= 0 && (text[j] === ' ' || text[j] === '\t')) j -= 1
        return j < 0 || text[j] === '\n'
      }
      while (i < n) {
        const ch = text[i]
        const code = text.charCodeAt(i)
        if (ch === '\n') {
          lineStart = true
          i += 1
          continue
        }
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\f' || ch === '\v') {
          i += 1
          continue
        }
        if (ch !== ' ' && ch !== '\t') {
          // A meaningful token resets the line-start flag after the checks that
          // need it below have had a chance to see it.
        }
        // Preprocessor directives (#include, #define, #region ...) take the whole
        // line; Rust attributes `#[...]` are not preprocessor lines.
        if (spec.preprocessor && ch === '#' && atLineStart(i)) {
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('meta', i, end, 'meta')
          i = end
          continue
        }
        if (i === 0 && ch === '#' && text[1] === '!') {
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('comment', i, end, 'com')
          i = end
          continue
        }
        // String prefixes come before identifiers: Python's f"..." / rb'...'.
        if (spec.prefixStrings && (hlIsIdentStart(code) || ch === '"' || ch === "'")) {
          HL_PY_PREFIX_RE.lastIndex = i
          const m = HL_PY_PREFIX_RE.exec(text)
          if (m && m.index === i) {
            const raw = m[0]
            let q = ''
            if (raw.endsWith('"""')) q = '"""'
            else if (raw.endsWith("'''")) q = "'''"
            else q = raw[raw.length - 1]
            const openAt = i + raw.length - q.length
            const end = hlReadQuoted(text, openAt, q, { multiline: q.length === 3 })
            push('string', i, end, 'str')
            i = end
            lineStart = false
            continue
          }
        }
        let matchedComment = false
        for (const marker of lineComments) {
          if (!text.startsWith(marker, i)) continue
          // Lua's block comment start `--[[` is checked below through blocks;
          // a plain line comment must not swallow it.
          if (marker === '--' && blocks.some((pair) => pair[0].startsWith('--') && text.startsWith(pair[0], i))) continue
          let end = text.indexOf('\n', i)
          if (end < 0) end = n
          push('comment', i, end, 'com')
          i = end
          matchedComment = true
          break
        }
        if (matchedComment) continue
        let matchedBlock = false
        for (const pair of blocks) {
          if (!text.startsWith(pair[0], i)) continue
          const closeAt = text.indexOf(pair[1], i + pair[0].length)
          const end = closeAt < 0 ? n : closeAt + pair[1].length
          push('comment', i, end, 'com')
          i = end
          matchedBlock = true
          break
        }
        if (matchedBlock) continue
        // PHP/XML processing instructions are not interesting syntactically.
        if (spec.family === 'c' && spec.lang === 'php' && (text.startsWith('<?', i) || text.startsWith('?>', i))) {
          const end = i + 2
          push('meta', i, end, 'meta')
          i = end
          lineStart = false
          continue
        }
        // Rust lifetimes / loop labels: 'a, 'static — but not a char literal 'a'.
        if (spec.lifetimes && ch === "'") {
          HL_RUST_LIFETIME_RE.lastIndex = i
          const lm = HL_RUST_LIFETIME_RE.exec(text)
          if (lm && lm.index === i) {
            push('meta', i, i + lm[0].length, 'type')
            i += lm[0].length
            lineStart = false
            continue
          }
        }
        // Shell / PowerShell variable expansions. $name is already an identifier
        // run (we allow $ as an identifier start); ${name} and specials need care.
        if (spec.shellVars && ch === '$') {
          if (text[i + 1] === '{') {
            const close = text.indexOf('}', i + 2)
            const end = close < 0 ? i + 2 : close + 1
            const raw = text.slice(i, end)
            const name = raw.slice(2, -1).replace(/^[!#]/, '').split(/[:\-+=?*@%^/\\[]/)[0]
            tokens.push({ type: 'ident', start: i, end, text: raw, name: name || raw, cls: 'var', role: null, shellVar: true })
            i = end
            lineStart = false
            continue
          }
          if (text[i + 1] && /[0-9?!#@$*\-]/.test(text[i + 1])) {
            push('meta', i, i + 2, 'builtin')
            i += 2
            lineStart = false
            continue
          }
          if (spec.family === 'powershell' && hlIsIdentStart(text.charCodeAt(i + 1) || 0)) {
            // PowerShell variables include $name and ${env:PATH}; the generic
            // identifier reader below already keeps the leading $.
          }
        }
        // Decorators and CSS at-rules.
        if (ch === '@' && spec.decorator && hlIsIdentStart(text.charCodeAt(i + 1) || 0)) {
          let j = i + 1
          j += 1
          while (j < n && hlIsIdentPart(text.charCodeAt(j))) j += 1
          push('meta', i, j, 'meta')
          i = j
          lineStart = false
          continue
        }
        if (ch === '#' && spec.hashColor) {
          HL_HEX_COLOR_RE.lastIndex = i
          const hm = HL_HEX_COLOR_RE.exec(text)
          if (hm && hm.index === i) {
            push('number', i, i + hm[0].length, 'num')
            i += hm[0].length
            lineStart = false
            continue
          }
        }
        // JavaScript / Ruby regex literals: only where an expression may start.
        if (spec.regex && ch === '/' && text[i + 1] !== '/' && text[i + 1] !== '*') {
          const prev = tokens.length ? tokens[tokens.length - 1] : null
          const allowed =
            !prev ||
            (prev.type === 'op' && !/^(\+\+|--|\)|\])$/.test(prev.text)) ||
            (prev.type === 'punct' && /^[([{,;:?]$/.test(prev.text)) ||
            (prev.type === 'ident' && /^(return|throw|case|delete|void|typeof|instanceof|in|of|new|yield|await|else|do|and|or|not|when)$/.test(prev.text))
          if (allowed) {
            let j = i + 1
            let inClass = false
            let ok = false
            while (j < n) {
              const c = text[j]
              if (c === '\\') { j += 2; continue }
              if (c === '\n') break
              if (c === '[') inClass = true
              else if (c === ']') inClass = false
              else if (c === '/' && !inClass) { ok = true; j += 1; break }
              j += 1
            }
            if (ok) {
              while (j < n && /[a-z]/i.test(text[j])) j += 1
              push('string', i, j, 'str')
              i = j
              lineStart = false
              continue
            }
          }
        }
        // Strings (triple first, then the configured single-char quotes).
        if (spec.triple && (text.startsWith('"""', i) || text.startsWith("'''", i))) {
          const q = text.startsWith('"""', i) ? '"""' : "'''"
          const end = hlReadQuoted(text, i, q, { multiline: true })
          push('string', i, end, 'str')
          i = end
          lineStart = false
          continue
        }
        if (spec.verbatimStrings && ch === '@' && text[i + 1] === '"') {
          // C# verbatim string: @"...""..." spans lines, only "" is an escape.
          let j = i + 2
          while (j < n) {
            if (text[j] === '"') {
              if (text[j + 1] === '"') { j += 2; continue }
              j += 1
              break
            }
            j += 1
          }
          push('string', i, j, 'str')
          i = j
          lineStart = false
          continue
        }
        if (quoteChars.includes(ch)) {
          const end = hlReadQuoted(text, i, ch, {
            multiline: multilineQuotes.includes(ch),
            doubled: Boolean(spec.sqlStrings && ch === "'"),
          })
          push('string', i, end, 'str')
          i = end
          lineStart = false
          continue
        }
        // Raw strings C++ R"delim( ... )delim" — at least keep them from being
        // scanned as code; exact delimiter support is not needed for highlighting.
        if (spec.rawStrings && ch === 'R' && text[i + 1] === '"') {
          const paren = text.indexOf('(', i + 2)
          if (paren > 0 && paren - i <= 18) {
            const delim = text.slice(i + 2, paren)
            const closeAt = text.indexOf(')' + delim + '"', paren + 1)
            const end = closeAt < 0 ? n : closeAt + delim.length + 2
            push('string', i, end, 'str')
            i = end
            lineStart = false
            continue
          }
        }
        // Numbers, including .5 and digit separators.
        if ((code >= 48 && code <= 57) || (ch === '.' && text.charCodeAt(i + 1) >= 48 && text.charCodeAt(i + 1) <= 57)) {
          HL_NUMBER_RE.lastIndex = i
          const nm = HL_NUMBER_RE.exec(text)
          if (nm && nm.index === i) {
            push('number', i, i + nm[0].length, 'num')
            i += nm[0].length
            lineStart = false
            continue
          }
        }
        if (hlIsIdentStart(code)) {
          let j = i + 1
          while (j < n) {
            if (hlIsIdentPart(text.charCodeAt(j))) { j += 1; continue }
            // PowerShell cmdlet/function names: Verb-Noun, but `a-b` without
            // letters on the right stays subtraction.
            if (spec.hyphenIdents && text[j] === '-' && hlIsIdentStart(text.charCodeAt(j + 1) || 0)) { j += 1; continue }
            break
          }
          tokens.push({ type: 'ident', start: i, end: j, text: text.slice(i, j), cls: null, role: null })
          i = j
          lineStart = false
          continue
        }
        if (ch === ':' && (text[i + 1] === '=' || text[i + 1] === ':')) {
          push('op', i, i + 2, null)
          i += 2
          lineStart = false
          continue
        }
        if ('+-*/%=<>!&|^~?@\\#'.includes(ch)) {
          let j = i + 1
          while (j < n && '+-*/%=<>!&|^~?@\\#'.includes(text[j])) {
            // Do not swallow a comment opener inside an operator run.
            if (text[j] === '/' && (text[j + 1] === '/' || text[j + 1] === '*')) break
            j += 1
          }
          push('op', i, j, null)
          i = j
          lineStart = false
          continue
        }
        if ('{}[]();,.:'.includes(ch)) {
          push('punct', i, i + 1, null)
          i += 1
          lineStart = false
          continue
        }
        // Anything else is opaque punctuation; keep its extent so a click can
        // still resolve to the exact source offset.
        push('punct', i, i + 1, null)
        i += 1
        lineStart = false
      }
      return tokens
    }

    // HTML / XML / Vue / Svelte template markup. Tags, attributes, quoted values,
    // comments, doctype and entities get their own classes. Embedded script/style
    // bodies are left as plain text: the outer markup still reads correctly and
    // no half-parsed JavaScript leaks into tag colouring.
    function hlLexMarkup(text) {
      const tokens = []
      const n = text.length
      const push = (type, start, end, cls) => {
        if (end > start) tokens.push({ type, start, end, text: text.slice(start, end), cls: cls || null })
      }
      let i = 0
      let scriptBody = ''
      // Built lazily and reused for every <script>/<style> close-tag search.
      // Calling text.toLowerCase() inside the loop was O(scripts * document).
      let lowerText = null
      while (i < n) {
        if (scriptBody) {
          // Raw body of <script>/<style>: consume until the matching closing tag.
          if (lowerText === null) lowerText = text.toLowerCase()
          const closeAt = lowerText.indexOf('</' + scriptBody, i)
          const end = closeAt < 0 ? n : closeAt
          i = end
          scriptBody = ''
          continue
        }
        const ch = text[i]
        if (ch !== '<') {
          // Text run: stop at the next tag opener. Entities are coloured inside
          // the run so a single pass is enough.
          let end = text.indexOf('<', i)
          if (end < 0) end = n
          let cursor = i
          while (cursor < end) {
            const amp = text.indexOf('&', cursor)
            if (amp < 0 || amp >= end) break
            const semi = text.indexOf(';', amp + 1)
            if (semi > amp && semi - amp <= 12 && /^&[#A-Za-z0-9]+;$/.test(text.slice(amp, semi + 1))) {
              if (amp > cursor) push('plain', cursor, amp, null)
              push('number', amp, semi + 1, 'num')
              cursor = semi + 1
            } else {
              cursor = amp + 1
            }
          }
          // Text itself is not emitted as a token; gaps are painted plain by the
          // parts builder. Only entities above break it up.
          i = end
          continue
        }
        if (text.startsWith('<!--', i)) {
          const closeAt = text.indexOf('-->', i + 4)
          const end = closeAt < 0 ? n : closeAt + 3
          push('comment', i, end, 'com')
          i = end
          continue
        }
        if (text.startsWith('<![CDATA[', i)) {
          const closeAt = text.indexOf(']]>', i + 9)
          const end = closeAt < 0 ? n : closeAt + 3
          push('string', i, end, 'str')
          i = end
          continue
        }
        if (text.startsWith('<!', i) || text.startsWith('<?', i)) {
          const closeAt = text.indexOf('>', i + 2)
          const end = closeAt < 0 ? n : closeAt + 1
          push('meta', i, end, 'meta')
          i = end
          continue
        }
        // Opening or closing tag.
        let j = i + 1
        let closing = false
        if (text[j] === '/') { closing = true; j += 1 }
        if (!/[A-Za-z_]/.test(text[j] || '')) {
          push('op', i, i + 1, null)
          i += 1
          continue
        }
        const nameStart = j
        while (j < n && /[A-Za-z0-9_:.-]/.test(text[j])) j += 1
        const tagName = text.slice(nameStart, j).toLowerCase()
        push('tag', nameStart, j, 'tag')
        // Attributes until the closing > (quotes respected).
        while (j < n) {
          if (text[j] === '>') { j += 1; break }
          if (text[j] === '/' && text[j + 1] === '>') { j += 2; break }
          if (text[j] === '<' && text[j + 1] === '/') break
          if (/\s/.test(text[j])) { j += 1; continue }
          // Attribute name (Vue/Alpine shorthands : @ # included).
          if (!/[A-Za-z_@:#.\[(]/.test(text[j])) { j += 1; continue }
          const attrStart = j
          j += 1
          let bracket = 0
          while (j < n) {
            const c = text[j]
            if (c === '[') bracket += 1
            else if (c === ']') bracket = Math.max(0, bracket - 1)
            if (bracket === 0 && (c === '=' || c === '>' || c === '/' || /\s/.test(c))) break
            j += 1
          }
          push('attr', attrStart, j, 'attr')
          while (j < n && /\s/.test(text[j])) j += 1
          if (text[j] === '=') {
            j += 1
            while (j < n && /\s/.test(text[j])) j += 1
            const q = text[j]
            if (q === '"' || q === "'") {
              const end = hlReadQuoted(text, j, q, { multiline: true })
              push('string', j, end, 'str')
              j = end
            } else {
              const valueStart = j
              while (j < n && !/[\s>]/.test(text[j])) j += 1
              push('string', valueStart, j, 'str')
            }
          }
        }
        i = j
        if (!closing && (tagName === 'script' || tagName === 'style')) scriptBody = tagName
      }
      return tokens
    }

    // ----------------------------------------------------------- annotator utils
    function hlWordIn(set, word, lower) {
      if (!set || !set.size) return false
      return set.has(word) || (lower !== undefined && set.has(lower))
    }

    function hlBaseClass(tok, spec, lower) {
      const word = tok.text
      const key = spec.ignoreCase ? lower : word
      if (hlWordIn(spec.constants, key, lower) || hlWordIn(spec.constants, word, lower)) {
        tok.literal = true
        return 'const'
      }
      if (hlWordIn(spec.keywords, key, lower)) return 'kw'
      if (hlWordIn(spec.types, key, lower)) return 'type'
      if (hlWordIn(spec.builtins, key, lower)) return 'builtin'
      if (spec.upperIsType && /^[A-Z][A-Za-z0-9_]*$/.test(word)) {
        if (spec.allCapsConst !== false && word.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(word)) return 'const'
        return 'type'
      }
      return spec.defaultPlain ? null : 'var'
    }

    function hlDefine(tok, kind, cls) {
      if (!tok) return
      tok.role = 'def'
      tok.kind = kind
      if (cls) tok.cls = cls
    }

    function hlRef(tok, kind, cls) {
      if (!tok) return
      if (!tok.role) {
        tok.role = 'ref'
        tok.kind = kind || 'variable'
      }
      if (!cls) return
      if (cls === 'fn' && (tok.cls === 'kw' || tok.cls === 'const' || tok.cls === 'type' || tok.cls === 'builtin')) return
      if (cls === 'prop' && (tok.cls === 'kw' || tok.cls === 'const' || tok.cls === 'type')) return
      tok.cls = cls
    }

    function hlBuildPairs(code) {
      const open = new Map()
      const close = new Map()
      const stack = []
      const pairs = { ')': '(', ']': '[', '}': '{' }
      for (let i = 0; i < code.length; i += 1) {
        const t = code[i]
        if (t.type !== 'punct') continue
        const text = t.text
        if (text === '(' || text === '[' || text === '{') stack.push({ text, i })
        else if (pairs[text]) {
          // Tolerate mismatches (editing half-written code) by unwinding to the
          // nearest matching opener instead of throwing.
          let at = stack.length - 1
          while (at >= 0 && stack[at].text !== pairs[text]) at -= 1
          if (at >= 0) {
            const opener = stack[at]
            stack.length = at
            open.set(opener.i, i)
            close.set(i, opener.i)
          }
        }
      }
      return { open, close }
    }

    function hlIsMember(prev) {
      return Boolean(prev) && (prev.text === '.' || prev.text === '?.' || prev.text === '->' || prev.text === '::')
    }

    // Index of the next token at or after `at` that sits at the same bracket
    // depth, starting from a delimiter. Used for function bodies/prototypes.
    function hlAfterClose(code, pairs, closeAt) {
      let p = closeAt + 1
      while (p < code.length) {
        const t = code[p]
        // Qualifiers between ) and { / ; in C-family signatures.
        if (t.type === 'ident' && /^(throws|where)$/.test(t.text)) {
          p += 1
          // Skip the exception/type list that belongs to the qualifier.
          while (p < code.length) {
            const x = code[p]
            if (x.type === 'ident' || x.type === 'punct' && (x.text === ',' || x.text === '.' || x.text === '[' || x.text === ']') || x.type === 'op' && /^([<>&*:]+)$/.test(x.text)) {
              p += 1
              continue
            }
            break
          }
          continue
        }
        if (t.type === 'ident' && /^(const|noexcept|override|final|mutable|volatile|synchronized|async|requires|sealed|abstract|extern|inline|constexpr|virtual)$/.test(t.text)) {
          p += 1
          // noexcept(expr) / requires(...) carry a parenthesised clause.
          if (code[p] && code[p].text === '(' && pairs.open && pairs.open.has(p)) p = pairs.open.get(p) + 1
          continue
        }
        // C++ constructor initializer list: `Foo() : a(1), b(2) {`.
        if (t.text === ':' && p + 1 < code.length) {
          let q = p + 1
          let depth = 0
          while (q < code.length) {
            const x = code[q]
            if (depth === 0 && (x.text === '{' || x.text === ';')) return q
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '{') depth += 1
              else if (x.text === ')' || x.text === '}') depth -= 1
            }
            q += 1
          }
          return p
        }
        return p
      }
      return -1
    }

    // Marks binding identifiers inside a parameter list.
    //   colonStyle: `name: Type` (Kotlin/Swift/TS) — the first identifier of a
    //               segment is the binding.
    //   otherwise:  `Type name` (C/Java/C#/PHP/Go) — the last identifier before
    //               `=` in the segment is the binding.
    // The `{...}` body that follows a parameter list, when there is one. Used to
    // give parameters (and other locals) a lexical lifetime for go-to-definition,
    // so a parameter named `prefix` in a constructor cannot shadow a field for
    // references in a different method.
    function hlBodyScopeAfter(code, closeAt) {
      for (let q = closeAt + 1; q < code.length && q < closeAt + 120; q += 1) {
        const t = code[q]
        if (t.text === ';') return null
        if (t.text === '=>') {
          if (!(code[q + 1] && code[q + 1].text === '{')) return null
          q += 1
          const open = code[q]
          let depth = 0
          for (let k = q; k < code.length; k += 1) {
            if (code[k].text === '{') depth += 1
            else if (code[k].text === '}') {
              depth -= 1
              if (depth === 0) return { start: open.start, end: code[k].end }
            }
          }
          return null
        }
        if (t.text === '=' && !(code[q + 1] && code[q + 1].text === '>')) {
          // Expression-bodied function/method (Kotlin `= expr`, C++ `= default`).
          return null
        }
        if (t.text === '{') {
          let depth = 0
          for (let k = q; k < code.length; k += 1) {
            if (code[k].text === '{') depth += 1
            else if (code[k].text === '}') {
              depth -= 1
              if (depth === 0) return { start: t.start, end: code[k].end }
            }
          }
          return null
        }
      }
      return null
    }

    function hlMarkParams(code, openAt, closeAt, style, roles) {
      const bodyScope = hlBodyScopeAfter(code, closeAt)
      // Split the span at top-level (relative to this parameter list) commas.
      let depth = 0
      let angle = 0
      let start = openAt + 1
      const segments = []
      for (let p = openAt + 1; p < closeAt; p += 1) {
        const t = code[p]
        if (t.type === 'punct') {
          const x = t.text
          if (x === '(' || x === '[' || x === '{') depth += 1
          else if (x === ')' || x === ']' || x === '}') depth = Math.max(0, depth - 1)
          else if (x === ',' && depth === 0 && angle === 0) {
            segments.push([start, p])
            start = p + 1
          }
        } else if (t.type === 'op') {
          if (t.text === '<') angle += 1
          else if (t.text === '>') angle = Math.max(0, angle - 1)
          else if (t.text === '>>' || t.text === '>>>') angle = Math.max(0, angle - 2)
        }
      }
      if (start < closeAt) segments.push([start, closeAt])
      for (const [from, to] of segments) {
        // Cut a default value at the segment's own top level.
        let d = 0
        let end = to
        for (let p = from; p < to; p += 1) {
          const t = code[p]
          if (t.type === 'punct') {
            if (t.text === '(' || t.text === '[' || t.text === '{') d += 1
            else if (t.text === ')' || t.text === ']' || t.text === '}') d = Math.max(0, d - 1)
          }
          if (d === 0 && t.type === 'op' && t.text === '=') { end = p; break }
        }
        const idents = []
        let d2 = 0
        for (let p = from; p < end; p += 1) {
          const t = code[p]
          if (t.type === 'punct') {
            if (t.text === '(' || t.text === '[' || t.text === '{') d2 += 1
            else if (t.text === ')' || t.text === ']' || t.text === '}') d2 = Math.max(0, d2 - 1)
          }
          if (t.type === 'ident') idents.push({ tok: t, idx: p, depth: d2, angle })
        }
        if (!idents.length) continue
        let binding = null
        if (style === 'first') {
          binding = idents[0].tok
        } else if (style === 'colon') {
          // Skip leading TS modifiers (public/private/readonly) and Rust `mut`.
          const first = idents.find((x) => !/^(public|private|protected|readonly|override|mut|ref|out|in)$/.test(x.tok.text))
          if (!first) continue
          const afterFirst = code[first.idx + 1]
          // Destructured parameter `{a, b}: T` has no single binding; leave the
          // pieces as ordinary identifiers rather than guessing.
          if (afterFirst && afterFirst.text === ':') binding = first.tok
          else if (idents.length === 1) binding = first.tok
          else {
            // Go/Rust `mut x`: only one candidate after dropping modifiers.
            const rest = idents.filter((x) => x !== first && !/^(mut|ref|const)$/.test(x.tok.text))
            if (!rest.length && first) binding = first.tok
          }
        } else {
          binding = idents[idents.length - 1].tok
        }
        if (binding && binding.type === 'ident' && binding.cls !== 'type' && binding.cls !== 'kw' && binding.cls !== 'const' && !/^(void|mut|ref|out|in|params|this)$/.test(binding.text)) {
          hlDefine(binding, 'param', binding.cls === 'type' ? 'var' : binding.cls === 'builtin' ? 'builtin' : 'var')
          if (bodyScope) binding.scope = bodyScope
          roles.push(binding)
        }
      }
    }

    // A small stack of enclosing brace owners lets method/property heuristics
    // know whether they are inside a class/struct/object body. Only the presence
    // of a class-like owner matters; it is intentionally tolerant of TS types.
    function hlClassScopes(code, pairs, classWords) {
      const scopes = new Array(code.length).fill(null)
      const stack = []
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        if (t.type === 'punct' && t.text === '{') {
          let owner = null
          // Look back past class/struct/interface/object header until the statement boundary.
          for (let q = p - 1, steps = 0; q >= 0 && steps < 24; q -= 1, steps += 1) {
            const x = code[q]
            if (x.type === 'punct' && (x.text === ';' || x.text === '}' || x.text === '{')) break
            if (x.type === 'ident' && classWords.has(x.text)) { owner = x.text; break }
          }
          stack.push({ owner })
        } else if (t.type === 'punct' && t.text === '}') {
          stack.pop()
        }
        scopes[p] = stack.length ? stack[stack.length - 1].owner : null
      }
      return scopes
    }

    function hlGapNewline(text, left, right) {
      return text.slice(left.end, right.start).includes('\n')
    }

    const HL_JS_DECL_MODIFIERS = new Set(['async', 'static', 'get', 'set', 'public', 'private', 'protected', 'readonly', 'abstract', 'override', 'declare'])

    // Does the token at `at` start a function expression / arrow function?
    function hlJsLooksFunction(code, pairs, at) {
      let q = at
      if (!code[q]) return false
      if (code[q].text === 'async') q += 1
      const t = code[q]
      if (!t) return false
      if (t.text === 'function') return true
      if (t.type === 'ident' && code[q + 1] && code[q + 1].text === '=>') return true
      if (t.text === '(' && pairs.open.has(q)) {
        const close = pairs.open.get(q)
        const after = code[close + 1]
        if (after && after.text === '=>') return true
        // TS generic arrow: <T>(x: T) => ...
      }
      return false
    }

    function hlAnnotateJS(code, text, spec, pairs, scopes, roles) {
      const ts = Boolean(spec.typescript)
      const n = code.length
      const declWords = new Set(['const', 'let', 'var', 'using'])

      // Read a variable declaration beginning at keyword index p. It records
      // every top-level binding (including comma-separated declarators) and
      // classifies arrow/function initialisers as functions.
      const markDeclaration = (p) => {
        let q = p + 1
        let expecting = true
        let inInit = false
        let prev = code[p]
        while (q < n) {
          const t = code[q]
          if (!t) break
          if (!expecting && prev && hlGapNewline(text, prev, t)) {
            // A newline ends the statement unless the previous token asks for
            // continuation or the next line starts a comma-separated binding.
            const continues = prev.type === 'op' && !/^(\+\+|--|!|~)$/.test(prev.text)
            const prevWord = prev.type === 'ident' && /^(const|let|var|of|in|await|yield|return|new|typeof|void|delete)$/.test(prev.text)
            if (!continues && !prevWord && t.text !== ',' && inInit) break
          }
          if (expecting) {
            if (t.type === 'ident' && t.cls !== 'kw') {
              // Optional TS definite assignment `x!` / optional `x?`.
              let r = q + 1
              if (code[r] && (code[r].text === '!' || code[r].text === '?')) r += 1
              // Skip a TS type annotation before the initializer.
              if (ts && code[r] && code[r].text === ':') {
                r += 1
                while (r < n) {
                  const x = code[r]
                  if (x.text === '=' || x.text === ',' || x.text === ';') break
                  if (x.text === '(' || x.text === '[' || x.text === '{') {
                    const c = pairs.open.get(r)
                    r = c === undefined ? r + 1 : c + 1
                    continue
                  }
                  r += 1
                }
              }
              let kind = 'variable'
              if (code[r] && code[r].text === '=' && hlJsLooksFunction(code, pairs, r + 1)) kind = 'function'
              const allCapsConst = t.text.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(t.text) && code[p].text === 'const'
              hlDefine(t, kind, kind === 'function' ? 'fn' : allCapsConst ? 'const' : 'var')
              roles.push(t)
              q = r
              prev = t
              expecting = false
              if (code[q] && code[q].text === '=') {
                inInit = true
                prev = code[q]
                q += 1
              }
              continue
            }
            if (t.text === '{' || t.text === '[') {
              const close = pairs.open.get(q)
              const after = close === undefined ? q + 1 : close + 1
              const kind = code[after] && code[after].text === '=' && hlJsLooksFunction(code, pairs, after + 1) ? 'function' : 'variable'
              hlDefinePattern(close, kind, roles, code, pairs, q)
              q = after
              expecting = false
              if (code[q] && code[q].text === '=') {
                inInit = true
                prev = code[q]
                q += 1
              }
              continue
            }
            break
          }
          // Inside an initializer: only top-level commas can start another
          // binding; bracket groups are skipped wholesale.
          if (t.type === 'punct' && (t.text === '(' || t.text === '[' || t.text === '{')) {
            const close = pairs.open.get(q)
            if (close === undefined) break
            prev = code[close]
            q = close + 1
            continue
          }
          if (t.text === ',') {
            expecting = true
            inInit = false
            prev = t
            q += 1
            continue
          }
          if (t.text === ';' || t.text === ')' || (t.type === 'ident' && (t.text === 'of' || t.text === 'in'))) break
          prev = t
          q += 1
        }
      }
      const hlDefinePattern = (close, kind, rolesList, codeList, pairMap, openAt) => {
        if (close === undefined) return
        let nested = 0
        for (let k = openAt + 1; k < close; k += 1) {
          const t = codeList[k]
          if (t.type === 'punct' && (t.text === '{' || t.text === '[')) nested += 1
          else if (t.type === 'punct' && (t.text === '}' || t.text === ']')) nested -= 1
          if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.cls === 'type') continue
          const before = codeList[k - 1]
          const after = codeList[k + 1]
          if (before && before.text === '=') continue
          if (after && after.text === ':' && codeList[k - 2] && codeList[k - 2].text !== '...') continue
          if (before && (before.text === '.' || before.text === '?.')) continue
          if (after && after.text === '(') continue
          hlDefine(t, kind === 'function' ? 'function' : 'variable', 'var')
          rolesList.push(t)
        }
      }

      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        // const / let / var declarations
        if (declWords.has(t.text) && t.cls === 'kw') {
          markDeclaration(p)
          continue
        }
        if (t.text === 'function') {
          let q = p + 1
          if (code[q] && code[q].text === '*') q += 1
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), ts ? 'colon' : 'first', roles)
          }
          continue
        }
        if (t.text === 'class' || t.text === 'interface' || t.text === 'enum' || t.text === 'namespace' || t.text === 'module' || (ts && t.text === 'type')) {
          const q = p + 1
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'type', 'type')
            roles.push(code[q])
          }
          continue
        }
        if (t.text === 'catch' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
          hlMarkParams(code, p + 1, pairs.open.get(p + 1), 'first', roles)
          continue
        }
      }

      // Method definitions and their parameter lists.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls !== 'var' && t.cls !== 'prop' && t.cls !== 'fn') continue
        if (t.role === 'def') {
          // function declarations already marked: still mark their parameters.
          if (t.kind === 'function' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
            hlMarkParams(code, p + 1, pairs.open.get(p + 1), ts ? 'colon' : 'first', roles)
          }
          continue
        }
        if (!code[p + 1] || code[p + 1].text !== '(') continue
        const close = pairs.open.get(p + 1)
        if (close === undefined) continue
        const prev = code[p - 1]
        const after = code[close + 1]
        const prevOk = !prev || (prev.type === 'ident' && HL_JS_DECL_MODIFIERS.has(prev.text)) || ['{', '}', ';', ',', '*'].includes(prev.text)
        const inClass = Boolean(scopes[p])
        let methodLike = after && after.text === '{' && prevOk
        if (ts && inClass && after && (after.text === ':' || after.text === '{')) {
          // Interface/class method signature: `name(args): Type;` or `{`.
          methodLike = true
        }
        if (methodLike) {
          hlDefine(t, 'function', 'fn')
          roles.push(t)
          hlMarkParams(code, p + 1, close, ts ? 'colon' : 'first', roles)
        }
      }

      // Single-parameter arrows: `x => ...` (a parenthesised list is handled
      // below from its closing paren).
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type === 'ident' && t.cls === 'var' && code[p + 1] && code[p + 1].text === '=>') {
          hlDefine(t, 'param', 'var')
          roles.push(t)
        } else if (t.text === ')' && code[p + 1] && code[p + 1].text === '=>' && pairs.close.has(p)) {
          hlMarkParams(code, pairs.close.get(p), p, ts ? 'colon' : 'first', roles)
        }
      }

      // Class fields: `count = 0`, `name: string`, `handler = () => {}`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls !== 'var' || t.role === 'def') continue
        if (!scopes[p]) continue
        const prev = code[p - 1]
        const next = code[p + 1]
        const atMemberStart = !prev || ['{', '}', ';'].includes(prev.text) || (prev.type === 'ident' && HL_JS_DECL_MODIFIERS.has(prev.text)) || prev.text === '*'
        if (!atMemberStart || !next) continue
        if (next.text === '=') {
          const kind = hlJsLooksFunction(code, pairs, p + 2) ? 'function' : 'property'
          hlDefine(t, kind, kind === 'function' ? 'fn' : 'prop')
          roles.push(t)
        } else if (next.text === ':' || next.text === ';') {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
        }
      }

      // Calls, member accesses and object keys.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (hlIsMember(prev)) {
          if (next && next.type === 'op' && /^(=|\+=|-=|\*=|\/=|%=|&&=|\|\|=|\?\?=)$/.test(next.text)) {
            hlDefine(t, 'property', 'prop')
            roles.push(t)
          } else hlRef(t, 'property', 'prop')
          continue
        }
        if (next && next.text === ':' && prev && (prev.text === '{' || prev.text === ',')) {
          // Object literal / type-literal key. Not a binding; colour it like a
          // property and keep it out of the definition table.
          if (t.cls === 'var') t.cls = 'prop'
        }
      }
    }

    function hlDepths(code) {
      const depths = new Array(code.length).fill(0)
      let depth = 0
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        depths[p] = depth
        if (t.type !== 'punct') continue
        if (t.text === '(' || t.text === '[' || t.text === '{') depth += 1
        else if (t.text === ')' || t.text === ']' || t.text === '}') depth = Math.max(0, depth - 1)
      }
      return depths
    }

    function hlAnnotatePython(code, text, spec, pairs, roles) {
      const n = code.length
      const depths = hlDepths(code)
      const markTargets = (from, to, kinds) => {
        for (let k = from; k < to; k += 1) {
          const t = code[k]
          if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const') continue
          const prev = code[k - 1]
          const next = code[k + 1]
          if (prev && (prev.text === '.' || prev.text === '?.')) continue
          if (next && next.text === '(') continue
          if (next && next.text === ':' && depths[k] > depths[Math.min(to - 1, k)]) continue
          hlDefine(t, kinds || 'variable', 'var')
          roles.push(t)
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'def' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            hlDefine(name, 'function', 'fn')
            roles.push(name)
          }
          let q = p + 2
          // TS-style generic type params do not exist; Python's def name is
          // immediately followed by '('.
          if (name && name.type === 'ident') q = p + 2
          else q = p + 1
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), 'colon', roles)
          }
          continue
        }
        if (t.text === 'class' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'lambda' && t.cls === 'kw') {
          // Parameters run until the top-level colon that opens the body.
          let q = p + 1
          let d = 0
          for (; q < n; q += 1) {
            const x = code[q]
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '[' || x.text === '{') d += 1
              else if (x.text === ')' || x.text === ']' || x.text === '}') d -= 1
              else if (x.text === ':' && d === 0) break
            }
            if (x.type !== 'ident' || x.cls === 'kw' || x.cls === 'const') continue
            const prev = code[q - 1]
            const next = code[q + 1]
            if (prev && (prev.text === '.' || prev.text === '?.')) continue
            if (next && next.text === '(') continue
            if (next && next.text === '=') {
              // `x=default` — x is the binding, everything after = is an expression.
              hlDefine(x, 'param', 'var')
              roles.push(x)
              // Skip the default expression until a top-level comma.
              let dd = 0
              q += 1
              while (q + 1 < n) {
                const y = code[q + 1]
                if (y.type === 'punct') {
                  if (y.text === '(' || y.text === '[' || y.text === '{') dd += 1
                  else if (y.text === ')' || y.text === ']' || y.text === '}') dd -= 1
                  else if (y.text === ',' && dd === 0) break
                  else if (y.text === ':' && dd === 0) break
                }
                q += 1
              }
              continue
            }
            // `x: int` annotation inside lambda is rare; treat plain identifiers
            // before a comma/colon as bindings.
            if (next && (next.text === ',' || next.text === ':')) {
              hlDefine(x, 'param', 'var')
              roles.push(x)
            }
          }
          continue
        }
        if (t.text === 'for' && t.cls === 'kw') {
          let q = p + 1
          let d = 0
          for (; q < n; q += 1) {
            const x = code[q]
            if (x.type === 'punct') {
              if (x.text === '(' || x.text === '[' || x.text === '{') d += 1
              else if (x.text === ')' || x.text === ']' || x.text === '}') d -= 1
            }
            if (x.type === 'ident' && x.text === 'in' && x.cls === 'kw' && d === 0) break
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              const prev = code[q - 1]
              if (!prev || (prev.text !== '.' && prev.text !== '?.') || x === code[p + 1]) {
                if (!prev || prev.text !== '.') {
                  hlDefine(x, 'variable', 'var')
                  roles.push(x)
                }
              }
            }
          }
          continue
        }
        if (t.text === 'as' && t.cls === 'kw') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'import', 'var')
            roles.push(name)
          }
          continue
        }
      }

      // import / from ... import bindings. The name after `as` is marked above;
      // here the plain imported names become definitions that point at the
      // import statement (a later cross-file resolver can refine that target).
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.text !== 'import' || t.cls !== 'kw') continue
        let q = p + 1
        let depth = 0
        let expectName = true
        let prev = t
        while (q < n) {
          const x = code[q]
          if (depth === 0 && code[q - 1] !== t && hlGapNewline(text, prev, x) && prev.text !== ',' && prev.text !== '\\') break
          if (x.text === '(') { depth += 1; q += 1; prev = x; continue }
          if (x.text === ')') { depth -= 1; q += 1; prev = x; continue }
          if (x.text === ';') break
          if (x.type === 'ident' && x.cls === 'kw') {
            if (x.text === 'as' && code[q + 1] && code[q + 1].type === 'ident') {
              q += 2
              prev = code[q - 1]
              expectName = false
              continue
            }
            if (x.text === 'import') { expectName = true; q += 1; prev = x; continue }
            break
          }
          if (x.type === 'ident') {
            if (expectName && !x.role) {
              hlDefine(x, 'import', x.cls === 'type' ? 'type' : 'var')
              roles.push(x)
            }
            expectName = false
            q += 1
            prev = x
            continue
          }
          if (x.text === ',') { expectName = true; q += 1; prev = x; continue }
          if (x.text === '.') { q += 1; prev = x; continue }
          q += 1
          prev = x
        }
      }

      // Assignment targets: plain = and augmented assignments at statement
      // depth; walrus := at any depth. Keyword arguments live inside parens and
      // are therefore skipped by the depth check.
      const assignOps = new Set(['=', '+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '>>=', '<<=', '@='])
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op') continue
        const isWalrus = t.text === ':='
        if (!isWalrus && !assignOps.has(t.text)) continue
        if (!isWalrus && depths[p] !== 0) continue
        const prev = code[p - 1]
        if (!prev) continue
        if (prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          const before = code[p - 2]
          if (before && (before.text === '.' || before.text === '?.')) {
            // Attribute target: self.x = ... / obj.count += 1
            hlDefine(prev, 'property', 'prop')
            roles.push(prev)
          } else {
            // Skip keyword-argument shape `f(x=1)` even if bracket tracking was
            // confused by an unbalanced slice: a preceding '(' or ',' at a
            // deeper depth means this is an argument default.
            const inCall = before && (before.text === '(' || before.text === ',') && depths[p - 1] > 0
            if (!inCall) {
              const constName = prev.text.length > 1 && /^[A-Z][A-Z0-9_]*$/.test(prev.text)
              hlDefine(prev, 'variable', constName ? 'const' : 'var')
              roles.push(prev)
            }
          }
          // Tuple target: a, b = ... / a, b, c = ...
          if (!isWalrus && !(before && (before.text === '.' || before.text === '?.'))) {
            let q = p - 2
            while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
              const cand = code[q - 1]
              if (cand.cls !== 'kw' && cand.cls !== 'const' && !(code[q - 2] && code[q - 2].text === '.')) {
                hlDefine(cand, 'variable', 'var')
                roles.push(cand)
              }
              q -= 2
            }
          }
          continue
        }
        // Parenthesised / bracketed tuple target: (a, b) = ...
        if (!isWalrus && (prev.text === ')' || prev.text === ']') && pairs.close.has(p - 1)) {
          const open = pairs.close.get(p - 1)
          markTargets(open + 1, p - 1, 'variable')
        }
      }

      // Calls and attribute accesses.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (prev && (prev.text === '.' || prev.text === '?.')) hlRef(t, 'property', 'prop')
      }
    }

    function hlSkipAnglesBack(code, q) {
      let t = code[q]
      if (!t || t.type !== 'op' || !/^>+$/.test(t.text)) return q
      let need = t.text.length
      q -= 1
      while (q >= 0 && need > 0) {
        const x = code[q]
        if (x.type === 'op') {
          if (/^<+$/.test(x.text)) need -= x.text.length
          else if (/^>+$/.test(x.text)) need += x.text.length
        }
        q -= 1
      }
      return q
    }

    // Skips a generic argument list starting at `<`; returns the token index
    // after its matching `>` (or -1 when it does not close).
    function hlSkipAnglesForward(code, q) {
      let t = code[q]
      if (!t || t.text !== '<') return q
      let need = 1
      q += 1
      while (q < code.length && need > 0) {
        const x = code[q]
        if (x.type === 'op') {
          if (/^<+$/.test(x.text)) need += x.text.length
          else if (/^>+$/.test(x.text)) need -= x.text.length
        }
        q += 1
      }
      return need === 0 ? q : -1
    }

    function hlAnnotateC(code, text, spec, pairs, scopes, roles) {
      const n = code.length
      const lang = spec.lang
      const colonParams = Boolean(spec.colonParams)
      const typeKeywordOk = /^(auto|var|dynamic|void|decltype|typeof|let|val)$/
      const typeLike = (tok) => {
        if (!tok || tok.type !== 'ident') return false
        if (tok.cls === 'type') return true
        return typeKeywordOk.test(tok.text) && lang !== 'php'
      }
      // Index of the type token that precedes a declarator name, stepping over
      // pointers, references, nullable markers and generic argument lists.
      const typeBefore = (p) => {
        let q = p - 1
        while (q >= 0) {
          const t = code[q]
          if (t.type === 'op' && /^[*&?]+$/.test(t.text)) { q -= 1; continue }
          if (t.text === '...') { q -= 1; continue }
          if (t.type === 'op' && /^>+$/.test(t.text)) {
            const at = hlSkipAnglesBack(code, q)
            if (at < 0) return null
            q = at
            continue
          }
          break
        }
        return q >= 0 ? code[q] : null
      }
      const declFuncWords = new Set(['function', 'func', 'fun', 'sub'])

      // Keyword-introduced declarations.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.cls === 'kw' && (t.text === 'class' || t.text === 'struct' || t.text === 'interface' || t.text === 'enum' || t.text === 'trait' || t.text === 'union' || t.text === 'protocol' || t.text === 'record' || t.text === 'namespace' || t.text === 'extension')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          // `enum class Color` — skip to the real name.
          if (name && name.text === 'class') {
            const real = code[p + 2]
            if (real && real.type === 'ident') {
              hlDefine(real, 'type', 'type')
              roles.push(real)
            }
          }
          continue
        }
        if (declFuncWords.has(t.text) && (t.cls === 'kw' || lang === 'php')) {
          let q = p + 1
          if (lang === 'php' && code[q] && code[q].text === '&') q += 1
          if (code[q] && code[q].text === '<') {
            const afterAngles = hlSkipAnglesForward(code, q)
            if (afterAngles > 0) q = afterAngles
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw' && code[q].cls !== 'const') {
            // PHP `function list()` would be a keyword, guarded above.
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
          }
          if (code[q] && code[q].text === '<') {
            const afterAngles = hlSkipAnglesForward(code, q)
            if (afterAngles > 0) q = afterAngles
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), colonParams ? 'colon' : 'last', roles)
          }
          continue
        }
        if (lang === 'kotlin' && t.text === 'val' || lang === 'kotlin' && t.text === 'var') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'swift' && (t.text === 'let' || t.text === 'var')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'dart' && /^(final|const|var|late)$/.test(t.text)) {
          // `final int x`, `final String? name`, `final x = 1`: skip type tokens
          // until the first identifier that is not a modifier or a type.
          let q = p + 1
          while (q < n) {
            const x = code[q]
            if (x.type === 'op' && /^[?*]+$/.test(x.text)) { q += 1; continue }
            if (x.type === 'ident' && (x.cls === 'kw' || x.cls === 'type')) { q += 1; continue }
            break
          }
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, scopes[p] ? 'property' : 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (lang === 'kotlin' && (t.text === 'typealias')) {
          const name = code[p + 1]
          if (name && name.type === 'ident') { hlDefine(name, 'type', 'type'); roles.push(name) }
        }
      }

      // `Type name` style declarations (C/C++/Java/C#/Dart/PHP typed vars).
      if (lang !== 'swift' && lang !== 'kotlin') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'ident' || t.cls !== 'var' || t.role === 'def') continue
          if (t.text.startsWith('$')) continue
          const prev = code[p - 1]
          if (hlIsMember(prev)) continue
          const next = code[p + 1]
          if (next && next.text === '(') continue // function/prototype, handled below
          const before = typeBefore(p)
          if (!typeLike(before)) continue
          // `returnType name` at statement level is much more likely a variable
          // than anything else once the next token is not '('.
          hlDefine(t, scopes[p] ? 'property' : 'variable', 'var')
          roles.push(t)
        }
      }

      // PHP's sigil variables: assignment targets, properties and parameters.
      if (lang === 'php') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'ident' || !t.text.startsWith('$') || t.role === 'def') continue
          if (/^\$(this|GLOBALS|_SERVER|_GET|_POST|_SESSION|_COOKIE|_FILES|_ENV|_REQUEST)$/.test(t.text)) {
            if (t.cls === 'var') t.cls = 'builtin'
            continue
          }
          const next = code[p + 1]
          const prev = code[p - 1]
          if (next && next.type === 'op' && /^(=|\+=|-=|\*=|\/=|\.=|\?\?=|\*\*=)$/.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          } else if (prev && prev.type === 'ident' && /^(public|private|protected|var|readonly|static)$/.test(prev.text)) {
            hlDefine(t, 'property', 'prop')
            roles.push(t)
          }
        }
      }

      // Function definitions, prototypes, constructors and calls.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.cls === 'kw' || t.cls === 'const') continue
        const next = code[p + 1]
        if (!next || next.text !== '(' || !pairs.open.has(p + 1)) {
          // Non-call identifiers after a member operator become properties.
          if (t.role !== 'def' && hlIsMember(code[p - 1])) hlRef(t, 'property', 'prop')
          continue
        }
        const close = pairs.open.get(p + 1)
        // Already marked by a keyword (`fun foo`, `function foo`, `def`).
        if (t.role === 'def' && t.kind === 'function') continue
        const prev = code[p - 1]
        const afterIdx = hlAfterClose(code, pairs, close)
        const after = afterIdx >= 0 ? code[afterIdx] : null
        let isDef = false
        if (!hlIsMember(prev) && !(prev && prev.type === 'op' && !/^[*&>]+$/.test(prev.text)) && !(prev && prev.type === 'ident' && /^(new|return|throw|case|sizeof|delete|await|yield|else|do|in|of|typeof|instanceof|echo|print|require|include|import)$/.test(prev.text))) {
          if (after && after.text === '{') isDef = true
          else if (typeLike(typeBefore(p)) && after && (after.text === ';' || after.type === 'ident' && /^(throws|where|const|override|noexcept|requires)$/.test(after.text))) isDef = true
          // Java/C#/C++ constructors and interface methods: inside a class
          // body and followed by `{` or `;`.
          else if (
            scopes[p] &&
            after &&
            (after.text === '{' || after.text === ';' || after.text === ':') &&
            (!prev ||
              prev.text === '{' || prev.text === '}' || prev.text === ';' || prev.text === '*' ||
              (prev.type === 'ident' && (prev.cls === 'type' || (prev.cls === 'kw' && /^(public|private|protected|internal|static|final|abstract|virtual|override|async|unsafe|extern|sealed|readonly|partial|default|synchronized|native|strictfp|new|fun|func)$/.test(prev.text)))))
          )
            isDef = true
        }
        if (isDef) {
          hlDefine(t, 'function', 'fn')
          roles.push(t)
          hlMarkParams(code, p + 1, close, colonParams ? 'colon' : 'last', roles)
        } else {
          hlRef(t, 'function', 'fn')
        }
      }
    }

    function hlAnnotateGo(code, text, spec, pairs, roles) {
      const n = code.length
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'func') {
          let q = p + 1
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            // `func (r *T) Name(` is a method; `func(x int) {` is a closure.
            const close = pairs.open.get(q)
            const after = code[close + 1]
            if (after && after.type === 'ident' && after.cls !== 'kw' && code[close + 2] && (code[close + 2].text === '(' || code[close + 2].text === '[')) {
              hlMarkParams(code, q, close, 'first', roles)
              for (let k = q + 1; k < close; k += 1) {
                const r = code[k]
                if (r.type === 'ident' && /^[A-Z]/.test(r.text) && r.cls === 'var') {
                  r.cls = 'type'
                  r.role = 'ref'
                  r.kind = 'type'
                }
              }
              q = close + 1
            } else {
              hlMarkParams(code, q, close, 'first', roles)
              continue
            }
          }
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'function', 'fn')
            roles.push(name)
            q += 1
            if (code[q] && code[q].text === '[' && pairs.open.has(q)) q = pairs.open.get(q) + 1
            if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
            }
          }
          continue
        }
        if (t.text === 'type') {
          let q = p + 1
          if (code[q] && code[q].text === '(') {
            const close = pairs.open.get(q)
            if (close !== undefined) {
              // Grouped type declarations: one name per line.
              for (let k = q + 1; k < close; k += 1) {
                const x = code[k]
                if (x.type !== 'ident' || x.cls === 'kw') continue
                const prev = code[k - 1]
                const next = code[k + 1]
                const atStart = !prev || prev.text === '(' || (prev.end < x.start && text.slice(prev.end, x.start).includes('\n'))
                if (atStart && next && (next.type === 'ident' || next.text === '[' || next.text === '*' || next.text === 'struct' || next.text === 'interface')) {
                  hlDefine(x, 'type', 'type')
                  roles.push(x)
                }
              }
            }
            continue
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], 'type', 'type')
            roles.push(code[q])
          }
          continue
        }
        if (t.text === 'var' || t.text === 'const') {
          let q = p + 1
          if (code[q] && code[q].text === '(') {
            const close = pairs.open.get(q)
            if (close !== undefined) {
              for (let k = q + 1; k < close; k += 1) {
                const x = code[k]
                if (x.type !== 'ident' || x.cls === 'kw') continue
                const prev = code[k - 1]
                const atStart = !prev || prev.text === '(' || text.slice(prev.end, x.start).includes('\n')
                if (atStart && (!code[k + 1] || code[k + 1].type === 'ident' || code[k + 1].text === '=' || code[k + 1].text === '[' || code[k + 1].text === '*')) {
                  hlDefine(x, 'variable', 'var')
                  roles.push(x)
                }
              }
            }
            continue
          }
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], 'variable', 'var')
            roles.push(code[q])
          }
          continue
        }
      }
      // Short variable declarations: `value := expr`, `a, b := f()`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op' || t.text !== ':=') continue
        const prev = code[p - 1]
        if (prev && prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          hlDefine(prev, 'variable', 'var')
          roles.push(prev)
          let q = p - 2
          while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
            const cand = code[q - 1]
            if (cand.cls !== 'kw' && cand.cls !== 'const') {
              hlDefine(cand, 'variable', 'var')
              roles.push(cand)
            }
            q -= 2
          }
        }
      }
      const goScopes = hlClassScopes(code, pairs, new Set(['struct', 'interface']))
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const nextTok = code[p + 1]
        if (t.cls === 'var' && t.role !== 'def' && goScopes[p] === 'struct' && nextTok && (nextTok.cls === 'type' || nextTok.cls === 'builtin' || nextTok.text === '[' || nextTok.text === '*' || nextTok.text === 'map' || nextTok.text === 'chan' || nextTok.text === 'func' || nextTok.text === 'interface' || nextTok.text === 'struct')) {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (hlIsMember(prev)) hlRef(t, 'property', 'prop')
      }
    }

    function hlAnnotateRust(code, text, spec, pairs, scopes, roles) {
      const n = code.length
      const markPattern = (openAt, closeAt) => {
        for (let k = openAt + 1; k < closeAt; k += 1) {
          const x = code[k]
          if (x.type !== 'ident' || x.cls === 'kw' || x.cls === 'const' || x.cls === 'type') continue
          const before = code[k - 1]
          const after = code[k + 1]
          if (before && (before.text === '.' || before.text === '::')) continue
          if (after && after.text === ':' && before && before.text !== 'mut') continue
          if (after && after.text === '(') continue
          hlDefine(x, 'variable', 'var')
          roles.push(x)
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.text === 'fn') {
          const q0 = p + 1
          let q = q0
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
            q += 1
            if (code[q] && code[q].text === '<') {
              const after = hlSkipAnglesForward(code, q)
              if (after > 0) q = after
            }
            if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'colon', roles)
            }
          }
          continue
        }
        if (t.text === 'let') {
          let q = p + 1
          if (code[q] && code[q].text === 'mut') q += 1
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'variable', 'var')
            roles.push(name)
          } else if (name && (name.text === '(' || name.text === '[') && pairs.open.has(q)) {
            markPattern(q, pairs.open.get(q))
          }
          continue
        }
        if (t.text === 'const' || t.text === 'static') {
          let q = p + 1
          if (code[q] && code[q].text === 'mut') q += 1
          const name = code[q]
          if (name && name.type === 'ident' && name.cls !== 'kw' && name.cls !== 'const') {
            hlDefine(name, 'variable', 'const')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'struct' || t.text === 'enum' || t.text === 'trait' || t.text === 'union' || t.text === 'type' || t.text === 'mod') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'type', 'type')
            roles.push(name)
          }
          continue
        }
        if (t.text === 'impl') {
          const name = code[p + 1]
          if (name && name.type === 'ident') {
            if (!name.role) { name.role = 'ref'; name.kind = 'type' }
            if (name.cls === 'var') name.cls = 'type'
          }
          continue
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (scopes[p] === 'struct' && next && next.text === ':') {
          hlDefine(t, 'property', 'prop')
          roles.push(t)
          continue
        }
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (next && next.text === '!') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (prev && (prev.text === '.' || prev.text === '::')) {
          hlRef(t, 'property', 'prop')
          continue
        }
        if (next && next.text === ':' && prev && (prev.text === '{' || prev.text === ',')) {
          if (t.cls === 'var') t.cls = 'prop'
        }
      }
    }

    function hlAnnotateShell(code, text, spec, pairs, roles) {
      const n = code.length
      const ps = spec.family === 'powershell'
      const assignment = /^(=|\+=|-=|\*=|\/=|%=|\.=|\?\?=)$/
      const commandStart = (p) => {
        const t = code[p]
        const prev = code[p - 1]
        if (!prev) return true
        if (hlGapNewline(text, prev, t)) return true
        if (prev.type === 'op' && /^(&&|\|\||\||&|;)$/.test(prev.text)) return true
        if (prev.type === 'punct' && /^[;({)]$/.test(prev.text)) return true
        if (prev.type === 'ident' && /^(then|do|else|elif|time|exec|command|builtin|nohup|xargs|return|throw)$/i.test(prev.text)) return true
        return false
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const isVar = t.text.startsWith('$')
        if (isVar) {
          if (!t.name) t.name = t.text.replace(/^\$\{?/, '').replace(/\}$/, '')
          if (!t.cls) t.cls = 'var'
        }
        if (t.text === 'function' || (ps && (t.text === 'filter' || t.text === 'workflow'))) {
          let q = p + 1
          if (ps && code[q] && code[q].text === 'global') {
            // `function global:Name` — colon is a scope qualifier.
            if (code[q + 1] && code[q + 1].text === ':') q += 2
          }
          if (code[q] && code[q].type === 'ident') {
            hlDefine(code[q], 'function', 'fn')
            roles.push(code[q])
          }
          continue
        }
        if (ps && t.text.toLowerCase() === 'param' && code[p + 1] && code[p + 1].text === '(' && pairs.open.has(p + 1)) {
          const close = pairs.open.get(p + 1)
          for (let k = p + 2; k < close; k += 1) {
            const x = code[k]
            if (x.type === 'ident' && x.text.startsWith('$') && x.role !== 'def') {
              if (!x.name) x.name = x.text.replace(/^\$/, '')
              hlDefine(x, 'param', 'var')
              roles.push(x)
            }
          }
          continue
        }
        if (!ps && (t.text === 'for' || t.text === 'select')) {
          const name = code[p + 1]
          if (name && name.type === 'ident' && name.cls !== 'kw') {
            hlDefine(name, 'variable', 'var')
            roles.push(name)
          }
          continue
        }
        if (!ps && t.text === 'function') continue
        if (!isVar && t.role !== 'def') {
          const next = code[p + 1]
          if (next && next.type === 'op' && assignment.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
            continue
          }
          const prev = code[p - 1]
          if (!ps && prev && prev.type === 'ident' && /^(local|export|readonly|declare|typeset)$/.test(prev.text) && (!next || next.text === ';' || next.type === 'ident')) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
            continue
          }
          // `name() {` (shell) — empty parentheses mark a function definition.
          if (!ps && next && next.text === '(' && pairs.open.has(p + 1)) {
            const close = pairs.open.get(p + 1)
            if (close === p + 2 && code[close + 1] && code[close + 1].text === '{') {
              hlDefine(t, 'function', 'fn')
              roles.push(t)
              continue
            }
          }
        }
        if (isVar) {
          const next = code[p + 1]
          if (next && next.type === 'op' && assignment.test(next.text)) {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          }
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const' || t.cls === 'builtin' || t.role === 'def') continue
        if (t.cls === null && commandStart(p)) {
          t.cls = 'fn'
          t.role = t.role || 'ref'
          t.kind = t.kind || 'function'
        }
      }
    }

    function hlAnnotateSQL(code, text, spec, pairs, roles) {
      const n = code.length
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const word = t.text.toLowerCase()
        if (word === 'function' || word === 'procedure') {
          const name = code[p + 1]
          if (name && name.type === 'ident' && !(name.cls === 'kw' && name.cls !== 'builtin')) {
            if (name.cls !== 'kw' || name.text.toLowerCase() === 'function') {
              hlDefine(name, 'function', 'fn')
              roles.push(name)
              if (code[p + 2] && code[p + 2].text === '(' && pairs.open.has(p + 2)) {
                const close = pairs.open.get(p + 2)
                for (let k = p + 3; k < close; k += 1) {
                  const x = code[k]
                  if (x.type === 'ident' && x.cls === null) {
                    hlDefine(x, 'param', 'var')
                    roles.push(x)
                  }
                }
              }
            }
          }
          continue
        }
        if (word === 'declare') {
          let q = p + 1
          while (q < n && code[q].type !== 'ident') q += 1
          if (q < n && code[q].role !== 'def') {
            hlDefine(code[q], 'variable', 'var')
            roles.push(code[q])
          }
          continue
        }
        if (word === 'create') {
          // CREATE [OR REPLACE] [TEMP] TABLE [IF NOT EXISTS] name
          let q = p + 1
          const kinds = /^(table|view|index|trigger|database|schema|sequence|type)$/
          while (q < n && q - p < 12) {
            const x = code[q]
            if (x.type === 'ident') {
              const lx = x.text.toLowerCase()
              if (kinds.test(lx)) {
                q += 1
                // optional CONCURRENTLY / UNIQUE already before kind; skip IF NOT EXISTS
                while (q < n && code[q].type === 'ident' && /^(if|not|exists|only)$/.test(code[q].text.toLowerCase())) q += 1
                if (code[q] && code[q].type === 'ident' && code[q].cls === null) {
                  hlDefine(code[q], 'type', 'type')
                  roles.push(code[q])
                }
                break
              }
            }
            q += 1
          }
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (t.role === 'def' || t.cls === 'kw' || t.cls === 'const' || t.cls === 'type') continue
        const next = code[p + 1]
        if (next && next.text === '(') {
          t.role = t.role || 'ref'
          t.kind = 'function'
          if (t.cls === null) t.cls = 'fn'
          continue
        }
        if (t.cls === null) t.cls = 'var'
      }
    }

    function hlAnnotateCSS(code, text, spec, pairs, roles) {
      const n = code.length
      const depths = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (t.text.startsWith('$')) {
          if (!t.name) t.name = t.text.slice(1)
          t.cls = 'var'
          if (next && next.text === ':') {
            hlDefine(t, 'variable', 'var')
            roles.push(t)
          }
          continue
        }
        if (t.cls === 'kw' || t.cls === 'const') continue
        if (prev && prev.type === 'number' && prev.end === t.start) {
          // Unit suffix (px, rem, ms, fr ...) belongs to the number visually.
          t.cls = 'num'
          continue
        }
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (depths[p] > 0) {
          if (next && next.text === ':') {
            const custom = prev && prev.type === 'op' && prev.text === '--'
            t.cls = custom ? 'var' : 'prop'
            if (custom) {
              if (!t.name) t.name = '--' + t.text
              hlDefine(t, 'property', 'var')
              roles.push(t)
            }
            continue
          }
          // Inside a declaration block a bare identifier is a value; leave
          // unknown values plain unless they look like a SCSS variable above.
          continue
        }
        // Selectors and at-rule preludes.
        if (!next || next.text !== ':') {
          if (t.cls === null) t.cls = 'tag'
        } else if (prev && (prev.text === '.' || prev.text === '#')) {
          t.cls = 'tag'
        }
      }
      // Custom property references: var(--name) — one ident preceded by `--`.
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.role === 'def') continue
        const prev = code[p - 1]
        if (prev && prev.type === 'op' && prev.text === '--') {
          if (t.cls === null || t.cls === 'var' || t.cls === 'prop') {
            if (!t.name) t.name = '--' + t.text
            t.cls = 'var'
            if (!t.role) { t.role = 'ref'; t.kind = 'property' }
          }
        }
      }
    }

    function hlAnnotateData(code, text, spec, pairs, roles) {
      const n = code.length
      const family = spec.family
      if (family === 'json') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          if (t.type !== 'string') continue
          const next = code[p + 1]
          if (next && next.text === ':') t.cls = 'prop'
        }
        return
      }
      const firstOnLine = (p) => {
        if (p === 0) return true
        const prev = code[p - 1]
        const t = code[p]
        if (hlGapNewline(text, prev, t)) return true
        if (family === 'yaml' && prev.text === '-' && (p - 1 === 0 || hlGapNewline(text, code[p - 2], prev))) return true
        return false
      }
      if (family === 'yaml') {
        for (let p = 0; p < n; p += 1) {
          const t = code[p]
          const next = code[p + 1]
          if ((t.type === 'ident' || t.type === 'string') && next && next.text === ':') {
            const prev = code[p - 1]
            const keyPos = firstOnLine(p) || (prev && (prev.text === '{' || prev.text === ',') && depthsSafeOpen(code, pairs, p))
            if (keyPos) {
              if (t.type === 'ident') {
                if (t.cls === 'kw' || t.cls === 'const') continue
                hlDefine(t, 'property', 'prop')
                roles.push(t)
              } else t.cls = 'prop'
            }
          }
        }
        return
      }
      // TOML / INI: [section] headers and key = value pairs.
      const sectionDepth = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        const prev = code[p - 1]
        const next = code[p + 1]
        const indent = t.type === 'ident'
        if (indent && prev && prev.text === '[' && sectionDepth[p] > 0) {
          if (t.cls === null || t.cls === 'var' || t.cls === 'prop') {
            hlDefine(t, 'type', 'type')
            roles.push(t)
          }
          continue
        }
        if (t.type !== 'ident' && t.type !== 'string') continue
        if (!next) continue
        const keySep = family === 'toml' ? next.text === '=' : next.text === '=' || next.text === ':'
        const dotted = family === 'toml' && next.text === '.'
        if (!keySep && !dotted) continue
        const atKey = firstOnLine(p) || (prev && (prev.text === '.' || prev.text === '{' || prev.text === ',') && sectionDepth[p] <= 1)
        if (!atKey) continue
        if (t.type === 'ident') {
          if (t.cls === 'kw' || t.cls === 'const') continue
          hlDefine(t, 'property', 'prop')
          roles.push(t)
        } else t.cls = 'prop'
      }
    }

    // True when the nearest unmatched opener around p is `{` or `[` (an inline
    // mapping/list), as opposed to top-level plain text.
    function depthsSafeOpen(code, pairs, p) {
      for (let q = p - 1; q >= 0; q -= 1) {
        const t = code[q]
        if (t.type !== 'punct') continue
        if (t.text === '{' || t.text === '[') {
          return pairs.open.has(q) && pairs.open.get(q) > p
        }
        if (t.text === '}' || t.text === ']') return false
      }
      return false
    }

    function hlAnnotateScripting(code, text, spec, pairs, roles) {
      const n = code.length
      const ruby = spec.family === 'ruby'
      const isAssign = /^(=|\+=|-=|\*=|\/=|%=|\*\*=|\.=|\|\|=|&&=|\/\/=)$/
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident') continue
        if (ruby && (t.text === 'def' || t.text === 'class' || t.text === 'module')) {
          let q = p + 1
          // `def self.name` / `class Foo::Bar`
          if (t.text === 'def' && code[q] && code[q].text === 'self' && code[q + 1] && code[q + 1].text === '.') q += 2
          if (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            hlDefine(code[q], t.text === 'def' ? 'function' : 'type', t.text === 'def' ? 'fn' : 'type')
            roles.push(code[q])
            q += 1
            while (code[q] && code[q].text === '::' || code[q] && code[q].text === '.' && code[q + 1] && code[q + 1].type === 'ident' && t.text !== 'def') {
              q += 1
              if (code[q] && code[q].type === 'ident') { hlDefine(code[q], 'type', 'type'); roles.push(code[q]); q += 1 }
            }
            if (t.text === 'def' && code[q] && code[q].text === '(' && pairs.open.has(q)) {
              hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
            }
          }
          continue
        }
        if (!ruby && t.text === 'function') {
          let q = p + 1
          let last = null
          while (code[q] && code[q].type === 'ident' && code[q].cls !== 'kw') {
            last = code[q]
            q += 1
            if (code[q] && (code[q].text === '.' || code[q].text === ':')) q += 1
            else break
          }
          if (last) {
            hlDefine(last, 'function', 'fn')
            roles.push(last)
          }
          if (code[q] && code[q].text === '(' && pairs.open.has(q)) {
            hlMarkParams(code, q, pairs.open.get(q), 'first', roles)
          }
          continue
        }
        if (!ruby && t.text === 'local') {
          let q = p + 1
          if (code[q] && code[q].text === 'function') continue
          while (code[q] && (code[q].type === 'ident' || code[q].text === ',')) {
            const x = code[q]
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              hlDefine(x, 'variable', 'var')
              roles.push(x)
            }
            q += 1
          }
          continue
        }
        if (!ruby && t.text === 'for') {
          let q = p + 1
          while (code[q] && code[q].text !== 'in' && code[q].text !== '=' && code[q].text !== 'do') {
            const x = code[q]
            if (x.type === 'ident' && x.cls !== 'kw' && x.cls !== 'const') {
              hlDefine(x, 'variable', 'var')
              roles.push(x)
            }
            q += 1
          }
          continue
        }
      }
      // Assignment targets (local variables and table/instance properties).
      const depths = hlDepths(code)
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'op' || !isAssign.test(t.text)) continue
        if (!ruby && t.text === '=' && depths[p] > 0) {
          // Lua table fields `{ name = value }` are properties, but local
          // assignments inside parentheses are still definitions; keep them.
        }
        const prev = code[p - 1]
        if (!prev) continue
        if (prev.type === 'ident' && prev.cls !== 'kw' && prev.cls !== 'const') {
          const before = code[p - 2]
          if (before && (before.text === '.' || before.text === '::')) {
            hlDefine(prev, 'property', 'prop')
            roles.push(prev)
          } else {
            hlDefine(prev, 'variable', 'var')
            roles.push(prev)
          }
          let q = p - 2
          while (q >= 0 && code[q].text === ',' && code[q - 1] && code[q - 1].type === 'ident') {
            const cand = code[q - 1]
            if (cand.cls !== 'kw' && cand.cls !== 'const') {
              hlDefine(cand, 'variable', 'var')
              roles.push(cand)
            }
            q -= 2
          }
        }
      }
      for (let p = 0; p < n; p += 1) {
        const t = code[p]
        if (t.type !== 'ident' || t.cls === 'kw' || t.cls === 'const' || t.role === 'def') continue
        const prev = code[p - 1]
        const next = code[p + 1]
        if (next && next.text === '(') {
          hlRef(t, 'function', 'fn')
          continue
        }
        if (ruby && next && next.text === ':' && prev && (prev.text === ':' || prev.type === 'ident')) {
          // Ruby symbols (`:name`) / hash keys (`name: value`).
          if (prev.text === ':') t.cls = 'var'
          else if (prev.text === '{' || prev.text === ',') t.cls = 'prop'
          continue
        }
        if (hlIsMember(prev)) hlRef(t, 'property', 'prop')
      }
    }

    const HL_CLASS_WORDS = hlWords('class interface enum struct trait object union protocol extension actor record namespace impl')
    const HL_LEGACY_KEYWORDS = new Set([
      ...HL_KW_JS, ...HL_KW_PY, 'fn', 'let', 'mut', 'pub', 'use', 'impl', 'trait', 'fun', 'val', 'echo',
    ])
    const HL_LEGACY_RE = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\/\/[^\n]*|#[^\n]*)|(\b\d[\d._]*\b)|([A-Za-z_$][\w$]*)/g

    // The previous generic highlighter, kept for plain text and Markdown source
    // (where a code-keyword table would be misleading). Each line is independent.
    function hlLegacyParts(line) {
      if (typeof line !== 'string') return []
      const parts = []
      const re = HL_LEGACY_RE
      re.lastIndex = 0
      let last = 0
      let match = re.exec(line)
      while (match) {
        if (match.index > last) parts.push(line.slice(last, match.index))
        const nextChar = line.charAt(match.index + match[0].length)
        const cls = match[1]
          ? 'str'
          : match[2]
            ? 'com'
            : match[3]
              ? 'num'
              : HL_LEGACY_KEYWORDS.has(match[4])
                ? 'kw'
                : nextChar === '('
                  ? 'fn'
                  : null
        if (cls) parts.push({ cls, text: match[0] })
        else parts.push(match[0])
        last = match.index + match[0].length
        match = re.exec(line)
      }
      if (last < line.length) parts.push(line.slice(last))
      return parts
    }

    function hlAnnotate(code, text, spec) {
      for (const t of code) {
        if (t.type !== 'ident') continue
        t.role = null
        t.kind = null
        t.cls = hlBaseClass(t, spec, spec.ignoreCase ? t.text.toLowerCase() : undefined)
      }
      const pairs = hlBuildPairs(code)
      const roles = []
      const family = spec.family
      if (family === 'js') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateJS(code, text, spec, pairs, scopes, roles)
      } else if (family === 'python') {
        hlAnnotatePython(code, text, spec, pairs, roles)
      } else if (family === 'c') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateC(code, text, spec, pairs, scopes, roles)
      } else if (family === 'go') {
        hlAnnotateGo(code, text, spec, pairs, roles)
      } else if (family === 'rust') {
        const scopes = hlClassScopes(code, pairs, HL_CLASS_WORDS)
        hlAnnotateRust(code, text, spec, pairs, scopes, roles)
      } else if (family === 'shell' || family === 'powershell') {
        hlAnnotateShell(code, text, spec, pairs, roles)
      } else if (family === 'sql') {
        hlAnnotateSQL(code, text, spec, pairs, roles)
      } else if (family === 'css') {
        hlAnnotateCSS(code, text, spec, pairs, roles)
      } else if (family === 'json' || family === 'yaml' || family === 'toml' || family === 'ini') {
        hlAnnotateData(code, text, spec, pairs, roles)
      } else if (family === 'ruby' || family === 'lua') {
        hlAnnotateScripting(code, text, spec, pairs, roles)
      }
      return { pairs, roles }
    }

    function hlPartsFromTokens(text, tokens) {
      const lines = [[]]
      const append = (str, cls) => {
        if (!str) return
        let from = 0
        const len = str.length
        while (from < len) {
          const nl = str.indexOf('\n', from)
          const chunk = nl < 0 ? str.slice(from) : str.slice(from, nl)
          if (chunk) {
            const cur = lines[lines.length - 1]
            const last = cur[cur.length - 1]
            if (cls) {
              if (last && typeof last === 'object' && last.cls === cls) last.text += chunk
              else cur.push({ cls, text: chunk })
            } else if (typeof last === 'string') cur[cur.length - 1] = last + chunk
            else cur.push(chunk)
          }
          if (nl < 0) break
          lines.push([])
          from = nl + 1
        }
      }
      let pos = 0
      for (const t of tokens) {
        if (t.start < pos) continue
        if (t.start > pos) append(text.slice(pos, t.start), null)
        append(t.text || text.slice(t.start, t.end), t.cls || null)
        pos = t.end
      }
      if (pos < text.length) append(text.slice(pos), null)
      return lines
    }

    function hlLineStarts(text) {
      const starts = [0]
      for (let i = 0; i < text.length; i += 1) {
        if (text.charCodeAt(i) === 10) starts.push(i + 1)
      }
      return starts
    }

    // Serialising one already-tokenised row once is much cheaper than creating
    // dozens of spans through createElement/appendChild on the scroll path. The
    // HTML is cached on the parts array itself and reused for every window that
    // shows this row again. Text is escaped; class names are fixed by the lexer.
    function hlEscapeHtml(value) {
      return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    }

    function hlPartsToHtml(parts) {
      let out = ''
      if (!Array.isArray(parts)) return out
      for (const part of parts) {
        if (typeof part === 'string') out += hlEscapeHtml(part)
        else if (part && part.text) {
          const cls = String(part.cls || '').replace(/[^a-z0-9_-]/gi, '')
          out += '<span class="dide-tk-' + cls + '">' + hlEscapeHtml(part.text) + '</span>'
        }
      }
      return out
    }

    function hlRowHtml(parts) {
      if (!Array.isArray(parts)) return ''
      if (typeof parts.html !== 'string') parts.html = hlPartsToHtml(parts)
      return parts.html
    }

    function hlLineColAt(starts, offset) {
      let low = 0
      let high = starts.length - 1
      while (low < high) {
        const mid = (low + high + 1) >> 1
        if (starts[mid] <= offset) low = mid
        else high = mid - 1
      }
      return { line: low + 1, col: Math.max(1, offset - starts[low] + 1) }
    }

    function hlSymbolKey(tok, lang) {
      let name = tok.name || tok.text
      if (tok.type === 'ident' && tok.cls !== null && tok.text.startsWith('$') && (lang === 'shell' || lang === 'powershell')) {
        if (!tok.name) name = name.replace(/^\$\{?/, '').replace(/\}$/, '')
      }
      if (lang === 'sql' || lang === 'powershell') name = name.toLowerCase()
      return name
    }

    // Give locals and parameters the lifetime of the braces that enclose them.
    // Function parameters already carry the body range found after their
    // signature; this fills in ordinary block-local declarations.
    function hlAssignLocalScopes(code, pairs) {
      const stack = []
      for (let p = 0; p < code.length; p += 1) {
        const t = code[p]
        if (t.type === 'punct' && t.text === '}') {
          stack.pop()
          continue
        }
        if (t.role === 'def' && (t.kind === 'variable' || t.kind === 'param') && !t.scope) {
          const openAt = stack.length ? stack[stack.length - 1] : undefined
          if (openAt !== undefined && pairs.open.has(openAt)) {
            const closeTok = code[pairs.open.get(openAt)]
            if (closeTok) t.scope = { start: code[openAt].start, end: closeTok.end }
          }
        }
        if (t.type === 'punct' && t.text === '{') stack.push(p)
      }
    }

    function hlBuildCodeModel(text, lang, spec) {
      const tokens = hlLexCode(text, spec)
      const code = tokens.filter((t) => t.type !== 'comment')
      const annotated = hlAnnotate(code, text, spec)
      hlAssignLocalScopes(code, annotated.pairs)
      const lines = hlPartsFromTokens(text, tokens)
      const idents = []
      const definitions = []
      for (const t of code) {
        if (t.type !== 'ident') continue
        t.symbol = hlSymbolKey(t, lang)
        idents.push(t)
        if (t.role === 'def') {
          definitions.push(t)
        }
      }
      return {
        lang,
        textLength: text.length,
        lines,
        idents,
        definitions,
        starts: hlLineStarts(text),
      }
    }

    function hlBuildMarkupModel(text, lang) {
      const tokens = hlLexMarkup(text)
      return {
        lang,
        textLength: text.length,
        lines: hlPartsFromTokens(text, tokens),
        idents: [],
        definitions: [],
        starts: hlLineStarts(text),
      }
    }

    function hlBuildLegacyModel(text, lang) {
      const rows = text ? text.split('\n') : []
      const lines = rows.map((line) => hlLegacyParts(line))
      return { lang, textLength: text.length, lines, idents: [], definitions: [], starts: hlLineStarts(text) }
    }

    const HL_MODEL_CACHE = new Map()
    // Two slots are enough for the active document plus a cross-file jump
    // target. The renderer keeps the compact per-document copy, so retaining six
    // full token models in the worker only added GC pressure on large files.
    const HL_MODEL_CACHE_MAX = 2
    function highlightModelFor(text, lang) {
      const source = typeof text === 'string' ? text : ''
      const language = lang && HL_SPECS[lang] ? lang : 'plain'
      const key = language + '\u0000' + source
      const cached = HL_MODEL_CACHE.get(key)
      if (cached) {
        HL_MODEL_CACHE.delete(key)
        HL_MODEL_CACHE.set(key, cached)
        return cached
      }
      const spec = HL_SPECS[language] || HL_SPECS.plain
      let model
      if (spec.family === 'plain' || spec.family === 'markdown') model = hlBuildLegacyModel(source, language)
      else if (spec.family === 'markup') model = hlBuildMarkupModel(source, language)
      else model = hlBuildCodeModel(source, language, spec)
      HL_MODEL_CACHE.set(key, model)
      while (HL_MODEL_CACHE.size > HL_MODEL_CACHE_MAX) {
        HL_MODEL_CACHE.delete(HL_MODEL_CACHE.keys().next().value)
      }
      return model
    }

    // Line-local fallback for find-hit slices and isolated preview snippets.
    const HL_LINE_CACHE = new Map()
    function highlightPartsFor(line, lang, prepared) {
      if (typeof line !== 'string') return []
      if (Array.isArray(prepared)) return prepared
      const language = lang && HL_SPECS[lang] ? lang : 'plain'
      const spec = HL_SPECS[language] || HL_SPECS.plain
      if (spec.family === 'plain' || spec.family === 'markdown') return hlLegacyParts(line)
      const key = language + '\u0000' + line
      const cached = HL_LINE_CACHE.get(key)
      if (cached) return cached
      let parts
      if (spec.family === 'markup') parts = hlPartsFromTokens(line, hlLexMarkup(line))[0] || []
      else {
        const tokens = hlLexCode(line, spec)
        const code = tokens.filter((t) => t.type !== 'comment')
        hlAnnotate(code, line, spec)
        parts = hlPartsFromTokens(line, tokens)[0] || []
      }
      if (HL_LINE_CACHE.size > 600) HL_LINE_CACHE.delete(HL_LINE_CACHE.keys().next().value)
      HL_LINE_CACHE.set(key, parts)
      return parts
    }

    // ----------------------------------------------------- go to definition
    // Compact model tokens arrive from the worker as typed arrays. Definitions
    // are materialised only on the first actual navigation, not on every idle
    // highlight build; a single clicked token is decoded on demand.
    function decodeCompactToken(model, index) {
      const start = model.tokenStarts[index]
      const end = model.tokenEnds[index]
      const tok = {
        type: 'ident',
        start: start,
        end: end,
        text: model.source.slice(start, end),
        cls: model.clsDict[model.tokenCls[index]] || null,
        role: model.roleDict[model.tokenRole[index]] || null,
        kind: model.kindDict[model.tokenKind[index]] || null,
      }
      if (model.tokenFlags[index] & 1) tok.literal = true
      const named = model.tokenNames ? model.tokenNames.get(index) : undefined
      if (named !== undefined) tok.name = named
      tok.symbol = hlSymbolKey(tok, model.lang)
      const scope = model.scopeByIndex ? model.scopeByIndex.get(index) : undefined
      if (scope) tok.scope = scope
      return tok
    }

    function modelDefinitions(model) {
      if (!model) return []
      if (!model.compact) return model.definitions || []
      if (model.definitions) return model.definitions
      const list = []
      const indexes = model.defIndexes || []
      for (let at = 0; at < indexes.length; at += 1) {
        const tok = decodeCompactToken(model, indexes[at])
        const start = model.defScopeStarts ? model.defScopeStarts[at] : -1
        const end = model.defScopeEnds ? model.defScopeEnds[at] : -1
        if (start >= 0 && end > start) tok.scope = { start: start, end: end }
        list.push(tok)
      }
      model.definitions = list
      return list
    }

    function hlTokenAt(model, offset) {
      if (model && model.compact) {
        const starts = model.tokenStarts
        if (!starts || !starts.length) return null
        const at = Math.max(0, Math.min(Number(offset) || 0, model.textLength || 0))
        let low = 0
        let high = starts.length - 1
        let found = -1
        while (low <= high) {
          const mid = (low + high) >> 1
          if (starts[mid] <= at) {
            found = mid
            low = mid + 1
          } else high = mid - 1
        }
        if (found < 0) return null
        const tok = decodeCompactToken(model, found)
        if (at < tok.start || at > tok.end) return null
        if (at === tok.end && at !== tok.start && /[A-Za-z0-9_$]/.test(model.source[at] || '')) return null
        return tok
      }
      if (!model || !model.idents || !model.idents.length) return null
      const idents = model.idents
      const at = Math.max(0, Math.min(Number(offset) || 0, model.textLength || 0))
      let low = 0
      let high = idents.length - 1
      let found = -1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (idents[mid].start <= at) {
          found = mid
          low = mid + 1
        } else high = mid - 1
      }
      if (found < 0) return null
      // A caret sits in the gap after a token often (click on the right half of
      // the last glyph places it at `end`); accept that only when it is not on
      // whitespace far from the token.
      const tok = idents[found]
      if (at < tok.start || at > tok.end) return null
      if (at === tok.end && at !== tok.start && model._text && /[A-Za-z0-9_$]/.test(model._text[at] || '')) return null
      return tok
    }

    function hlIsJumpToken(tok) {
      if (!tok) return false
      if (tok.role === 'def') return true
      if (tok.cls === 'kw' || tok.cls === 'str' || tok.cls === 'com' || tok.cls === 'num') return false
      if (tok.cls === 'const') return tok.role === 'def' || !tok.literal
      return Boolean(tok.cls)
    }

    function findDefinitionAt(model, offset) {
      const definitions = modelDefinitions(model)
      if (!definitions.length) return null
      const tok = hlTokenAt(model, offset)
      if (!tok || !hlIsJumpToken(tok)) return null
      const self = (t) => {
        const pos = hlLineColAt(model.starts, t.start)
        return { name: t.name || t.text, kind: t.kind || 'variable', line: pos.line, col: pos.col, offset: t.start, token: t }
      }
      if (tok.role === 'def') return self(tok)
      const name = tok.symbol || hlSymbolKey(tok, model.lang)
      let pool = definitions.filter((d) => d.symbol === name)
      // Locals and parameters only exist inside their block. Fields/methods are
      // global for navigation, so a constructor parameter cannot shadow a field
      // for references in another method.
      pool = pool.filter((d) => !d.scope || (tok.start >= d.scope.start && tok.start <= d.scope.end))
      if (!pool.length) return null
      const wantKind = (kind) => {
        const exact = pool.filter((d) => d.kind === kind)
        if (exact.length) pool = exact
      }
      if (tok.kind === 'function' || tok.cls === 'fn') wantKind('function')
      else if (tok.cls === 'type') wantKind('type')
      else if (tok.kind === 'property' || tok.cls === 'prop') {
        const props = pool.filter((d) => d.kind === 'property')
        if (props.length) pool = props
        else wantKind('function')
      }
      let bestBefore = null
      let bestAfter = null
      for (const d of pool) {
        if (d.start < tok.start) {
          if (!bestBefore || d.start > bestBefore.start) bestBefore = d
        } else if (d.start > tok.end) {
          if (!bestAfter || d.start < bestAfter.start) bestAfter = d
        }
      }
      const chosen = bestBefore || bestAfter
      return chosen ? self(chosen) : null
    }

    // ------------------------------------------------- cross-file imports
    // Pure binding extraction and path candidates for local modules. The editor
    // only calls the Host for candidates after the user asks to jump; bare
    // package specifiers (node_modules / site-packages) are intentionally not
    // followed.
    function hlImportBindings(text, lang) {
      const bindings = new Map()
      const add = (local, source, imported) => {
        if (local && /^[A-Za-z_$][\w$]*$/.test(local)) bindings.set(local, { source, imported: imported || local })
      }
      if (lang === 'js' || lang === 'ts') {
        const fromRe = /\bimport\s+(?:type\s+)?([^;'"`]*?)\s+from\s*['"]([^'"]+)['"]/g
        let m
        while ((m = fromRe.exec(text))) {
          const clause = m[1]
          const source = m[2]
          const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause)
          if (ns) add(ns[1], source, '*')
          const brace = /\{([\s\S]*?)\}/.exec(clause)
          if (brace) {
            for (const raw of brace[1].split(',')) {
              const part = raw.trim().replace(/^type\s+/, '')
              if (!part) continue
              const alias = /\s+as\s+/.exec(part)
              if (alias) add(part.slice(alias.index + alias[0].length).trim(), source, part.slice(0, alias.index).trim())
              else add(part, source, part)
            }
          }
          const before = clause.replace(/\{[\s\S]*?\}/g, '').replace(/\*\s+as\s+[A-Za-z_$][\w$]*/g, '').trim()
          const defaultName = before.split(',')[0].trim()
          if (defaultName && /^[A-Za-z_$][\w$]*$/.test(defaultName)) add(defaultName, source, 'default')
        }
        const reqObjRe = /\b(?:const|let|var)\s*\{([\s\S]*?)\}\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g
        while ((m = reqObjRe.exec(text))) {
          for (const raw of m[1].split(',')) {
            const part = raw.trim()
            if (!part) continue
            const pair = /^([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)$/.exec(part)
            if (pair) add(pair[2], m[2], pair[1])
            else if (/^[A-Za-z_$][\w$]*$/.test(part)) add(part, m[2], part)
          }
        }
        const reqDefaultRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\(\s*['"]([^'"]+)['"]\s*\)/g
        while ((m = reqDefaultRe.exec(text))) add(m[1], m[2], 'default')
        return bindings
      }
      if (lang === 'python') {
        const fromRe = /(?:^|\n)[ \t]*from\s+([.\w]+)\s+import\s+(?:\(([\s\S]*?)\)|([^\n#]+))/g
        let m
        while ((m = fromRe.exec(text))) {
          const source = m[1]
          const clause = (m[2] || m[3] || '').replace(/\\\n/g, ' ').replace(/#[^\n]*/g, '')
          for (const raw of clause.split(',')) {
            const part = raw.trim().replace(/[()]/g, '')
            if (!part || part === '*') continue
            const alias = /^([A-Za-z_]\w*)\s+as\s+([A-Za-z_]\w*)$/.exec(part)
            if (alias) add(alias[2], source, alias[1])
            else if (/^[A-Za-z_]\w*$/.test(part)) add(part, source, part)
          }
        }
        const plainRe = /(?:^|\n)[ \t]*import\s+([^\n#]+)/g
        while ((m = plainRe.exec(text))) {
          for (const raw of m[1].split(',')) {
            const part = raw.trim()
            const alias = /^([A-Za-z_][\w]*(?:\.[A-Za-z_]\w*)*)\s+as\s+([A-Za-z_]\w*)$/.exec(part)
            if (alias) add(alias[2], alias[1], '*')
          }
        }
      }
      return bindings
    }

    function hlDirname(path) {
      const value = String(path || '')
      const cut = Math.max(value.lastIndexOf('\\'), value.lastIndexOf('/'))
      return cut < 0 ? '' : value.slice(0, cut)
    }

    function hlJoinPath(baseDir, relative) {
      const dir = String(baseDir || '')
      const sep = dir.includes('\\') ? '\\' : '/'
      const raw = String(relative || '').replace(/[\\/]+/g, sep)
      const driveMatch = /^([A-Za-z]:)/.exec(dir)
      const drive = driveMatch ? driveMatch[1] : ''
      const rest = (drive ? dir.slice(drive.length + 1) : dir) + sep + raw
      const parts = []
      for (const seg of rest.split(sep)) {
        if (!seg || seg === '.') continue
        if (seg === '..') {
          if (parts.length) parts.pop()
          continue
        }
        parts.push(seg)
      }
      return (drive ? drive + sep : sep) + parts.join(sep)
    }

    function hlImportCandidateFiles(currentPath, source, lang, workspaceRoot, importedName) {
      const spec = String(source || '')
      const out = []
      const push = (p) => {
        if (p && !out.includes(p)) out.push(p)
      }
      const sep = String(currentPath || '').includes('\\') ? '\\' : '/'
      if (lang === 'js' || lang === 'ts') {
        if (!spec.startsWith('.')) return out
        const base = hlJoinPath(hlDirname(currentPath), spec)
        const dot = base.lastIndexOf('.')
        const slash = Math.max(base.lastIndexOf('\\'), base.lastIndexOf('/'))
        if (dot > slash + 1 && /^\.(?:[cm]?[jt]sx?|json)$/i.test(base.slice(dot))) {
          push(base)
          return out
        }
        const tsFirst = lang === 'ts'
        const exts = tsFirst ? ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json'] : ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts', '.json']
        for (const ext of exts) push(base + ext)
        for (const ext of exts) push(base + sep + 'index' + ext)
        return out
      }
      if (lang === 'python') {
        const root = String(workspaceRoot || '')
        if (spec.startsWith('.')) {
          const dots = /^\.+/.exec(spec)[0].length
          let baseDir = hlDirname(currentPath)
          for (let i = 1; i < dots; i += 1) baseDir = hlDirname(baseDir)
          const rest = spec.slice(dots).replace(/\./g, '/')
          if (rest) {
            const base = hlJoinPath(baseDir, rest)
            push(base + '.py')
            push(base + sep + '__init__.py')
            push(base + sep + 'index.py')
          } else {
            // `from . import helper`: helper may be a symbol in __init__.py or a
            // sibling module file.
            push(hlJoinPath(baseDir, '__init__.py'))
            if (importedName && importedName !== '*') {
              const mod = hlJoinPath(baseDir, importedName)
              push(mod + '.py')
              push(mod + sep + '__init__.py')
            }
          }
          return out
        }
        const rel = spec.replace(/\./g, '/')
        const bases = [root, hlDirname(currentPath)].filter(Boolean)
        for (const baseDir of bases) {
          const base = hlJoinPath(baseDir, rel)
          push(base + '.py')
          push(base + sep + '__init__.py')
          if (importedName && importedName !== '*') {
            const sub = hlJoinPath(base, importedName)
            push(sub + '.py')
            push(sub + sep + '__init__.py')
          }
        }
      }
      return out
    }

    function hlDefinitionNamed(model, name, preferKind) {
      const definitions = modelDefinitions(model)
      if (!definitions.length) return null
      let pool = definitions.filter((d) => (d.name || d.text) === name || d.text === name)
      if (!pool.length) return null
      if (preferKind) {
        const exact = pool.filter((d) => d.kind === preferKind)
        if (exact.length) pool = exact
      }
      const d = pool[0]
      const pos = hlLineColAt(model.starts, d.start)
      return { name: d.name || d.text, kind: d.kind || 'variable', line: pos.line, col: pos.col, offset: d.start }
    }

    // Resolve `export default ...` to a named declaration when the default export
    // is not itself called `default`: default function/class declarations,
    // `export default identifier`, and `export { name as default }`.
    function hlDefaultExportDefinition(text, model, preferKind) {
      if (!model) return null
      const source = String(text || '')
      const pick = (raw) => {
        const name = String(raw || '').trim()
        if (!name) return null
        return hlDefinitionNamed(model, name, preferKind) || hlDefinitionNamed(model, name, null)
      }
      let match = /\bexport\s+default\s+(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)/.exec(source)
      if (match) {
        const found = pick(match[1])
        if (found) return found
      }
      match = /\bexport\s+default\s+([A-Za-z_$][\w$]*)\s*(?:;|\r?\n|$)/.exec(source)
      if (match) {
        const found = pick(match[1])
        if (found) return found
      }
      const lists = /\bexport\s*\{([\s\S]*?)\}/g
      while ((match = lists.exec(source))) {
        for (const raw of match[1].split(',')) {
          const alias = /^([A-Za-z_$][\w$]*)\s+as\s+default$/.exec(raw.trim())
          if (!alias) continue
          const found = pick(alias[1])
          if (found) return found
        }
      }
      return null
    }
    // <<< testable:language

  self.onmessage = function (event) {
    var request = event.data || {}
    try {
      var model = highlightModelFor(request.text, request.lang)
      var lineHtml = new Array(model.lines.length)
      for (var l = 0; l < model.lines.length; l += 1) lineHtml[l] = hlPartsToHtml(model.lines[l])
      var tokenStarts = [], tokenEnds = [], tokenCls = [], tokenRole = [], tokenKind = [], tokenFlags = []
      var clsDict = [""], roleDict = [""], kindDict = [""]
      var clsCode = new Map([["", 0]]), roleCode = new Map([["", 0]]), kindCode = new Map([["", 0]])
      var codeFor = function (dict, codes, value) {
        if (!value) return 0
        var at = codes.get(value)
        if (at === undefined) { at = dict.length; codes.set(value, at); dict.push(value) }
        return at
      }
      var nameIndexes = [], nameValues = []
      var indexes = new Map()
      for (var i = 0; i < model.idents.length; i += 1) {
        var token = model.idents[i]
        indexes.set(token, i)
        tokenStarts.push(token.start)
        tokenEnds.push(token.end)
        tokenCls.push(codeFor(clsDict, clsCode, token.cls))
        tokenRole.push(codeFor(roleDict, roleCode, token.role))
        tokenKind.push(codeFor(kindDict, kindCode, token.kind))
        tokenFlags.push(token.literal ? 1 : 0)
        if (typeof token.name === "string" && token.name !== token.text) {
          nameIndexes.push(i)
          nameValues.push(token.name)
        }
      }
      var defIndexes = [], defScopeStarts = [], defScopeEnds = []
      for (var j = 0; j < model.definitions.length; j += 1) {
        var definition = model.definitions[j]
        var at = indexes.get(definition)
        if (at === undefined) continue
        defIndexes.push(at)
        defScopeStarts.push(definition.scope ? definition.scope.start : -1)
        defScopeEnds.push(definition.scope ? definition.scope.end : -1)
      }
      var starts = Int32Array.from(model.starts)
      var tokenStartsPacked = Int32Array.from(tokenStarts)
      var tokenEndsPacked = Int32Array.from(tokenEnds)
      var tokenClsPacked = Uint16Array.from(tokenCls)
      var tokenRolePacked = Uint16Array.from(tokenRole)
      var tokenKindPacked = Uint16Array.from(tokenKind)
      var tokenFlagsPacked = Uint8Array.from(tokenFlags)
      var defIndexesPacked = Int32Array.from(defIndexes)
      var defScopeStartsPacked = Int32Array.from(defScopeStarts)
      var defScopeEndsPacked = Int32Array.from(defScopeEnds)
      var nameIndexesPacked = Int32Array.from(nameIndexes)
      var transfer = [
        starts.buffer, tokenStartsPacked.buffer, tokenEndsPacked.buffer, tokenClsPacked.buffer,
        tokenRolePacked.buffer, tokenKindPacked.buffer, tokenFlagsPacked.buffer,
        defIndexesPacked.buffer, defScopeStartsPacked.buffer, defScopeEndsPacked.buffer, nameIndexesPacked.buffer,
      ]
      self.postMessage({
        id: request.id,
        ok: true,
        model: {
          lang: model.lang,
          textLength: model.textLength,
          lineHtml: lineHtml,
          starts: starts,
          tokenStarts: tokenStartsPacked,
          tokenEnds: tokenEndsPacked,
          tokenCls: tokenClsPacked,
          tokenRole: tokenRolePacked,
          tokenKind: tokenKindPacked,
          tokenFlags: tokenFlagsPacked,
          clsDict: clsDict,
          roleDict: roleDict,
          kindDict: kindDict,
          nameIndexes: nameIndexesPacked,
          nameValues: nameValues,
          defIndexes: defIndexesPacked,
          defScopeStarts: defScopeStartsPacked,
          defScopeEnds: defScopeEndsPacked,
        },
      }, transfer)
    } catch (error) {
      self.postMessage({ id: request.id, ok: false, error: String((error && error.message) || error) })
    }
  }
})()
