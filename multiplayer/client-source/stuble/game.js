
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

;function engine(){
const {sin,cos,abs,hypot,random,PI}=Math,clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function arenaMap(m){return [3,4,6,7,9].includes(m)}
function create(map,humans,total,limit){
let arena=arenaMap(map),hunt=map===7,stars=[],players=[],haz=[],pads=[],length=[154,178,201,0,0,210,0,0,180,0,196][map]||0
for(let i=0;i<total;i++){
let human=humans[i],a=i*2.4,d=3+i%5
players.push({facing:PI,running:false,avatar:(i*13+map*7)%cast.length,score:0,shield:0,wing:i%7===0?1:0,name:'',color:i%10,ears:i%3!==1,admin:false,...human,bot:!human,x:arena?cos(a)*d:(human?2*(i-(humans.length-1)/2):((i%10)-4.5)*2.1),z:arena?sin(a)*d:human?0:[2.25,-2,4.35,-4][Math.floor(i/10)],y:0,v:0,dx:0,dz:0,stun:0,slide:0,dash:0,cool:0,fly:false,gun:0,lives:3,rank:0,boost:0,immune:arena?2.5:0,speed:8.6+random()*2.4,steer:0})
}
if(map===8){
 for(let i=0;i<6;i++){
  let z=18+i*28
  for(let j=-1;j<=1;j++)haz.push({kind:'gate',x:8*j,z,h:3.6,w:7.87,phase:(j+1)*1.266+i*.61})
  if(i%2)haz.push({kind:'rail',x:0,z:z+13,h:.82,w:24})
  else for(let s of [-1,1])haz.push({kind:'bar',x:6*s,z:z+13,h:.79,w:11.7,phase:i+s})
  pads.push({x:8*(i%3-1),z:z+7,launch:i%2===1})
 }
}else if(map===9){
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  let x=i*4-10,z=j*4-10
  if(hypot(x,z)<12)haz.push({kind:'tile',x,z,h:.35,w:4,phase:((i+2*j)%4)*1.15})
 }
 haz.push({kind:'bar',x:0,z:0,h:.72,w:23.6,phase:0})
}else if(map===10){
 for(let i=0;i<12;i++){
  let z=16+i*15,s=i%2?1:-1
  haz.push({kind:'cannon',x:s*13,z,w:3,h:2.7,phase:(i*.83)%3.45})
  if(i%3===2)haz.push({kind:'rail',x:0,z:z+7,w:17,h:.73})
  pads.push({x:s*7,z:z-6,launch:i%3!==2})
 }
}
else if(map===5){
for(let j=0;j<6;j++){
let z=19+j*32
for(let x of [-8,0,8])if(x!==((j%3)-1)*8)pads.push({x,z:z-5,launch:true})
haz.push({kind:'gap',x:0,z,w:24,h:.18})
if(j%2)for(let x of [-6,6])haz.push({kind:'bar',x,z:z+15,w:11.8,h:.82,phase:j+x})
else for(let x of [-7,0,7])haz.push({kind:'ball',x,z:z+16,w:3.3,h:3,amp:3,phase:j+x})
}
}else if(map===6){
for(let j=0;j<7;j++)haz.push({kind:'meteor',index:j,x:0,z:0,phase:j*.61,h:1.15,w:5})
haz.push({kind:'bar',x:0,z:0,w:24,h:.72,phase:0})
}else if(hunt){
for(let j=0;j<12;j++)stars.push({x:Math.cos(j*2.4)*(3+j%3*3.3),z:Math.sin(j*2.4)*(3+j%3*3.3),ready:0})
haz.push({kind:'bar',x:0,z:0,w:24,h:.72,phase:0})
}else if(!arena){
for(let j=0,z=16;z<length-6;j++,z+=14-map){
let type=(j+map)%4
if(type===0){
 if(map===1)for(let s of [-1,1])haz.push({kind:'rail',z,x:s*7.8,w:8.4,h:.87})
 else if(map===2)haz.push({kind:'rail',z,x:0,w:15,h:.78,amp:4,phase:j})
 else haz.push({kind:'rail',z,x:0,w:24,h:.82})
}
if(type===1)for(let s of [-1,1])haz.push({kind:'ball',x:6*s,z,w:3.3,h:3,amp:4,phase:s*1.45+j})
if(type===2&&map===2)haz.push({kind:'bar',x:0,z,w:20,h:.8,phase:j})
if(type===2&&map!==2)for(let s of [-1,1])haz.push({kind:'bar',x:s*6,z,w:11.8,h:.85,phase:j+s})
if(type===3)for(let s of [-1,0,1])haz.push({kind:'block',x:8*s,z,w:4,h:2.9,amp:2.7,phase:j})
pads.push({x:((j*7+map)%5-2)*4,z:z-6})
}
}else{
haz.push({kind:'bar',x:0,z:0,w:24,h:.72,phase:0})
if(map===4)haz.push({kind:'bar',x:0,z:0,w:24,h:.72,phase:PI/2})
else haz.push({kind:'wave',x:0,z:0,w:24,h:.75})
}
if(!arena)for(let j=0;j<length-10;j+=16){
for(let i of [-1,1])stars.push({x:i*((j/16*3)%9+1),z:j+7,ready:0})}
let zones=[]
if(map===0){
 for(let z of [37,93,135])zones.push({kind:'pond',x:0,z,w:24,len:12})
 for(let [i,b] of pads.entries())if(i%4===1){b.launch=true;b.x=(i%8===1?1:-1)*5}
}
if(map===1)for(let i=0;i<6;i++)zones.push({kind:'taffy',x:i%2?-4:4,z:22+i*26,w:13,len:7})
if(map===2)for(let i=0;i<7;i++)zones.push({kind:'wind',dir:i%2?1:-1,x:0,z:23+i*25,w:24,len:8})
return {map,zones,arena,hunt,stars,players,haz,pads,length,limit,elapsed:-3,over:false,finished:0,fx:[]}
}
function obstacle(h,g){
let t=g.elapsed
if(h.kind==='tile'){
 let phase=(Math.max(0,t)+h.phase)%4.6
 return [h.x,h.z,0,phase]
}
if(h.kind==='cannon'){
 let phase=((Math.max(0,t)+h.phase)%3.45)/3.45
 return [h.x*(1-2*phase),h.z+Math.sin(phase*PI)*1.8,0,phase]
}
if(h.kind==='gate')return [h.x,h.z,0,(Math.max(0,t)+h.phase)%3.8]

if(g.map===4&&h.kind==='bar')return [2.65*sin(t*.85),2.65*cos(t*.85),h.phase+t*(.78+Math.max(0,t)*.009)]
if(g.map===3&&h.kind==='wave')return [0,12*sin(t*.79),.43*sin(t*.63)]
if(h.kind==='meteor'){
let k=(Math.max(0,t)+h.phase)/4.3,n=Math.floor(k),a=(n*7+h.index)*2.4,r=2+(n*5+h.index*3.4)%8
return [r*cos(a),r*sin(a),0,(k-n)*4.3]}
return [h.x+(h.amp?sin(t*(1.5+g.map*.27)+h.phase)*h.amp:0),h.kind==='wave'?sin(t*.82)*12:h.z,h.kind==='bar'?h.phase+t*(g.arena?.81+Math.max(0,t)*.012:1.7):0]
}
function hit(p,x,z,force,arena){
if(p.shield>0)return
p.dx=x*force;p.dz=z*force;p.v=6;p.stun=.48;p.immune=arena?1.8:1.1;p.dash=0;p.slide=0;p.boost=0
if(arena)p.lives--
}
function action(g,i,k){
let p=g.players[i]
if(!p||p.rank||p.lives<=0||g.over||(g.elapsed<0&&k!=='fly'))return
if(k==='fly'&&p.admin){p.fly=!p.fly;p.v=0;return}
if(p.stun>0)return
if(k==='jump'&&p.y===0)p.v=10.7
if(k==='dive'&&p.cool<=0){p.dash=.36;p.slide=.7;p.cool=1.38}
if(p.admin&&p.gun<=0&&(k==='blast'||k==='pulse')){
let pulse=k==='pulse',near=g.players.filter(q=>q!==p&&!q.rank&&q.lives>0).sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))
if(!pulse&&!near.length)return
p.gun=pulse?2.2:.7
if(pulse)g.fx.push({x:p.x,z:p.z,y:p.y,time:.43,pulse})
for(let q of pulse?near:near.slice(0,1)){
let x=q.x-p.x,z=q.z-p.z,d=hypot(x,z)||1
if(pulse&&d>8)continue
if(!pulse)g.fx.push({x:p.x,z:p.z,y:p.y,X:q.x,Z:q.z,Y:q.y,time:.32,pulse})
if(q.immune<=0)hit(q,x/d,g.arena?z/d:-1,18,g.arena&&!g.hunt)
}
}
}
function step(g,inputs,dt){
if(g.over)return
g.elapsed+=dt
if(g.elapsed<0)return
let {arena,players,elapsed:t}=g
g.fx=g.fx.filter(f=>(f.time-=dt)>0)
let obstacles=g.haz.map(h=>obstacle(h,g))
players.forEach((p,i)=>{
if(p.rank||p.lives<=0)return
let input=inputs[i]||{},u=input.x||0,w=input.z||0
for(let k of ['shield','stun','immune','cool','dash','slide','boost','gun'])p[k]=Math.max(0,p[k]-dt)
if(p.bot){
if(arena){
u=clamp((cos(i*2.4+t*.42)*(4+i%5)-p.x)*.4,-1,1)
w=clamp((sin(i*2.4+t*.42)*(4+i%5)-p.z)*.4,-1,1)
if(g.hunt){
let nearest=Infinity
for(let star of g.stars)if(star.ready<=t){
let d=hypot(p.x-star.x,p.z-star.z)
if(d<nearest){nearest=d;u=star.x-p.x;w=star.z-p.z}
}
}
let danger=g.haz.some((h,j)=>{
if(h.kind==='tile')return obstacles[j][3]>3.13&&obstacles[j][3]<4.1&&abs(p.x-h.x)<2.2&&abs(p.z-h.z)<2.2
let [x,z,a]=obstacles[j]
return abs((p.z-z)*cos(a)-(p.x-x)*sin(a))<1.8
})
if(!p.y&&danger&&random()<dt*(i%3?5:13))action(g,i,'jump')
}else{
let n=g.haz.findIndex(h=>h.z>p.z)
if(n>=0){
let h=g.haz[n],d=h.z-p.z
if(g.cup&&g.round>0&&d>8&&p.cool<=0&&random()<dt*g.round*.4)action(g,i,'dive')
if(h.h<1&&d<(h.kind==="gap"?4.55:3.4)&&!p.y&&random()<dt*(4+(g.round||0)*3))action(g,i,'jump')
if(h.kind==='gate'&&d<13){
 let best=Infinity
 for(let gate of g.haz.slice(n,n+3)){
  let cycle=(t+gate.phase+d/10.3)%3.8
  let penalty=abs(gate.x-p.x)+(cycle>1.99||cycle<.1?10:0)
  if(penalty<best){best=penalty;p.steer=clamp((gate.x-p.x)*.4,-1,1)}
 }
}else if(h.kind==='cannon'&&d<8){
 let ball=obstacles[n],next=ball[0]-Math.sign(h.x)*7.54*d/10
 p.steer=abs(p.x-next)<2.4?(p.x<next?-.87:.87):0
}else if(h.h>=1&&d<10){
let xs=obstacles.slice(n,n+(h.kind==='ball'?2:3)).map(o=>o[0])
if(xs.some(x=>abs(p.x-x)<h.w/2+.85))p.steer=abs(p.x)>10?-Math.sign(p.x):xs.reduce((a,x)=>abs(p.x-x)<abs(p.x-a)?x:a,xs[0])>p.x?-1:1
else p.steer=0
}else p.steer=sin(i+t)*.28
u=p.steer
}
}}
if(!p.stun){
let speed=(p.dash?19:p.slide&&!p.y?13.8:p.bot?g.hunt?3.5+i%4*.56:p.speed*(g.cup?[.90,.953,1.0][g.round||0]:.89):11.6)+(p.boost?6:0)
if(!arena&&p.bot)w=1
if(!arena&&!p.shield&&p.y<.22)for(let b of g.zones){
 if(abs(p.z-b.z)>b.len/2||abs(p.x-b.x)>b.w/2)continue
 if(b.kind==='pond'&&abs(abs(p.x)-4.85)>2.18)speed*=.48
 if(b.kind==='wind')p.x+=b.dir*8*dt
 if(b.kind==='taffy')speed*=.43
}
let len=hypot(u,w)
if(len>.02)p.facing=Math.atan2(u,-w)
p.running=len>.02||p.dash>0
if(p.slide&&len===0){u=sin(p.facing);w=-cos(p.facing)}
if(p.slide&&!p.dash&&!p.y&&len>.02){u=u*.48+sin(p.heading??p.facing)*.52;w=w*.48-cos(p.heading??p.facing)*.52}
else p.heading=p.facing
let norm=Math.max(1,hypot(u,w))
p.x+=u/norm*speed*dt;p.z+=w/norm*speed*dt

}
p.x+=p.dx*dt;p.z+=p.dz*dt;p.dx*=Math.exp(-4*dt);p.dz*=Math.exp(-4*dt)
if(p.fly){p.y=Math.min(4.5,p.y+dt*13);p.v=0}
else {p.v-=27*dt;p.y=Math.max(0,p.y+p.v*dt);if(!p.y)p.v=0}
if(arena){
let r=hypot(p.x,p.z)
if(r>10.6){p.x*=10.6/r;p.z*=10.6/r}
}else{
p.z=Math.max(-10,p.z);p.x=clamp(p.x,-11.35,11.35)
for(let b of g.pads)if(p.y<.5&&!p.stun&&abs(b.x-p.x)<(b.launch?3:1.8)&&abs(b.z-p.z)<1.35){
if(b.launch){if(p.v<=0){p.v=16;p.boost=.6}}else if(!p.boost)p.boost=.92
}
if(p.z>=g.length&&g.finished<g.limit){p.rank=++g.finished;return}
}
if(p.y<2.6&&!p.stun)for(let [j,b] of g.stars.entries()){
if(t<b.ready||hypot(b.x-p.x,b.z-p.z)>1.24)continue
p.score++
if(g.hunt){
b.ready=t+2.4
let a=j*2.4+p.score*1.94+t,r=2+((j*7+p.score*2)%8)
b.x=r*cos(a);b.z=r*sin(a)
}else {b.ready=1000;if(p.score%3===0){p.shield=2.4;p.boost=2.4}}
}
if(!p.immune&&!p.shield)for(let j=0;j<g.haz.length;j++){
let h=g.haz[j];if(p.y>h.h)continue
if(h.kind==='tile'&&(obstacles[j][3]<3.45||obstacles[j][3]>4.3))continue
if(h.kind==='gate'&&obstacles[j][3]<2.14)continue
let [x,z,a]=obstacles[j],dx=p.x-x,dz=p.z-z
let touch=h.kind==='tile'?abs(dx)<2.02&&abs(dz)<2.02:h.kind==='cannon'?hypot(dx,dz)<1.79:h.kind==='meteor'?obstacles[j][3]>=3&&obstacles[j][3]<3.33&&hypot(dx,dz)<2.65:h.kind==='gap'?abs(dz)<2.25:h.kind==='ball'?hypot(dx,dz)<1.93:abs(dx*cos(a)+dz*sin(a))<h.w/2+.27&&abs(dz*cos(a)-dx*sin(a))<.68
if(touch&&g.hunt){p.score=Math.max(0,p.score-1);hit(p,dx>0?1:-1,dz>0?1:-1,9,false);break}
if(touch){hit(p,dx>0?1:-1,arena?(dz>0?1:-1):-1,arena?9:11,arena);break}
}
})
for(let i=0;i<players.length;i++)for(let j=0;j<i;j++){
let a=players[i],b=players[j]
if(a.rank||b.rank||!a.lives||!b.lives||abs(a.y-b.y)>1.1)continue
let x=a.x-b.x,z=a.z-b.z,d=hypot(x,z)||.01
if(d<.65){
let f=(.65-d)*.38/d;a.x+=x*f;b.x-=x*f;a.z+=z*f;b.z-=z*f
if(a.dash!==b.dash&&(a.dash||b.dash)){let q=a.dash?b:a,s=a.dash?-1:1;q.dx=s*x/d*10;q.dz=s*z/d*10}
}}
let humans=players.filter(p=>!p.bot)
g.over=g.hunt?t>=35||players.some(p=>p.score>=15):arena?t>=35||humans.every(p=>!p.lives):g.finished>=g.limit||t>=65
}
function won(g,p){return g.hunt?p.score===Math.max(...g.players.map(q=>q.score)):g.arena?p.lives>0:!!p.rank&&p.rank<=g.limit}
return {create,obstacle,step,action,arenaMap,won}
}
if(typeof module!=='undefined')module.exports=engine
function flatHUD(g,p,a){
let progress=g.arena?Math.max(a,0)/35:p.z/g.length
$('fill').style.width=Math.min(100,Math.max(0,progress*100))+'%'
let status=g.hunt?(duo?g.players.slice(0,countLocal).map((r,i)=>'P'+(i+1)+' '+r.score+' ★').join('　'):'★ '+p.score+' / 15'):g.arena?g.players.filter(q=>q.lives>0).length+' left':duo?g.players.slice(0,countLocal).map((r,i)=>'P'+(i+1)+' '+r.score+' ★').join('　'):p.shield?'SHIELD '+p.shield.toFixed(1)+'s':'★ '+p.score%3+' / 3'
$('status').textContent=status
}
let turn=0
const sheet=document.createElement('canvas')
let pen=sheet.getContext('2d')
function useCanvas(){
 $('cosmos').after(sheet)
 sheet.setAttribute('aria-label','Stuble Guys • Compatibility graphics')
 window.addEventListener('resize',fitCanvas)
 fitCanvas()
}
function fitCanvas(){
 let d=Math.min(data.quality,devicePixelRatio)
 sheet.width=innerWidth*d;sheet.height=innerHeight*d
 sheet.style.width=innerWidth+'px';sheet.style.height=innerHeight+'px'
 pen.setTransform(d,0,0,d,0,0)
}
function oval(x,y,w,h,c,a=0){
 pen.fillStyle=c;pen.beginPath();pen.ellipse(x,y,w,h,a,0,2*PI);pen.fill()
}
function poly(c,...xy){
 pen.beginPath();pen.moveTo(xy[0],xy[1])
 for(let i=2;i<xy.length;i+=2)pen.lineTo(xy[i],xy[i+1])
 pen.closePath();pen.fillStyle=c;pen.fill()
}
function line(c,w,x,y,u,v){
 pen.beginPath();pen.strokeStyle=c;pen.lineWidth=w;pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
}
function halo(x,y,r,c,w){
 pen.beginPath();pen.arc(x,y,r,0,PI*2);pen.strokeStyle=c;pen.lineWidth=w;pen.stroke()
}
function mascot(d,x,y,size,anim=0,back=false){
 if(d.avatar!==4)return drawExtra(d,x,y,size,anim,back);pen.save();pen.translate(x,y);pen.scale(size/127,size/100)
 pen.rotate(d.stun?d.stun*13:d.dash?.8:anim*.052)
 let c=colors[d.color],dark='#172046'
 for(let s of [-1,1]){
 if(d.wing)for(let j=0;j<3;j++){
 let tone=[white,white,'#48edff','#ca64ff'][d.wing]
 oval(s*(34-j*3),-6+j*7,20-j*2,5,'#442e8a',s*(-.65+.16*j))
 oval(s*(34-j*3),-8+j*7,20-j*2,4.3,tone,s*(-.65+.16*j))
 }
 oval(s*10,40+s*anim*4,10,9,dark)
 oval(s*10,45+s*anim*4,9,3,white)
 oval(s*21,18-s*anim*5,7,14,c,-s*.42)
 if(d.ears){
 poly(c,s*11,-31,s*26,-52,s*29,-17)
 poly(pink,s*16,-31,s*24,-45,s*25,-25)
 }}
 oval(0,19,19,21,c)
 if(!back)oval(0,22,13,14,white)
 oval(0,8,22,7,'#16e4dc')
 let coat=pen.createRadialGradient(-12,-30,2,0,-15,37)
 coat.addColorStop(0,'#fff7da');coat.addColorStop(.4,c);coat.addColorStop(1,'#391e6377')
 oval(0,-15,32,29,c);oval(0,-15,32,29,coat)
 for(let s of [-1,1])oval(31*s,-12,4,9,white)
 if(!back){
 oval(0,-13,28,21,dark);oval(0,-21,24,12,'#243c71')
 for(let s of [-1,1])oval(s*10,-13,2.8,6,'#8bfffe')
 oval(-14,-26,5,1.6,'#cdeaff',-.4)
 }else{oval(0,-14,13,13,'#ffffff37');oval(0,-14,7,7,white)}
 if(d.admin)oval(23,12,6,14,'#a84bff')
 if(d.shield>0)halo(0,0,54,'#fff540',4)
 pen.restore()
}
function flatPreview(color,wing,avatar){
 let c=document.createElement('canvas');c.width=c.height=200
 let old=pen;pen=c.getContext('2d');mascot({avatar,color,wing,ears:data.ears},100,107,168);pen=old
 return c.toDataURL()
}
const pieceCache=new Map()
function drawExtra(d,x,y,size,anim,back){
 let id=d.avatar,col=colors[d.color],skin=skinOf(id,col),a=accent[id],k=[id,d.color,d.ears].join('/')
 if(!pieceCache.has(k))pieceCache.set(k,equipment(id,col,d.ears).sort((a,b)=>a[4]-b[4]))
 pen.save();pen.translate(x,y);pen.scale(size/104,size/104);pen.rotate(d.stun?12*d.stun:d.dash?.72:.09*anim)
 for(let s of [-1,1]){
 if(d.wing)oval(19*s,4,15,5,[white,white,'#7dfaff',pink][d.wing],-s*.67)
 line(skin,6,6*s,14,6*s,39)
 line(skin,5,10*s,6,20*s,24+anim*s*6)
 oval(6*s,40+anim*s*3,6,5,col)
 oval(6*s,44+anim*s*3,6,2,a)
 oval(20*s,24+anim*s*6,id%36===26?6:3,id%36===26?6:3,id%36===26?red:skin)
 }
 oval(0,9,11,16,uniforms[id]);oval(0,18,10,2.5,col)
 oval(0,0,12,3,a)
 if(id%36>=12&&id%36<18)oval(0,11,back?13:3,back?15:3,back?purple:gold)
 oval(0,-14,17,16,skin)
 for(let [kind,c,x0,y0,z,w,h,l,r] of pieceCache.get(k)){
 let dx=29*x0,dy=-14-y0*29
 pen.save();pen.translate(dx,dy);pen.rotate(-r)
 if(kind==='o')oval(0,0,w*29,h*29,c)
 else if(kind==='p')poly(c,-w*29,14.5*h,w*29,14.5*h,0,-14.5*h)
 else{pen.fillStyle=c;let W=w*(kind==='b'?29:58);pen.fillRect(-W/2,-14.5*h,W,29*h)}
 pen.restore()
 }
 if(!back){
 for(let s of [-1,1]){oval(s*6,-13,4.8,6,white);oval(s*5,-13,2.5,3.6,ink)}
 oval(0,-6,3.2,1.8,ink)
 }
 if(d.admin)oval(18,8,4,10,'#a84bff')
 if(d.shield>0)halo(0,0,48,'#fff540',4)
 pen.restore()
}

function flatLobby(){
 let w=innerWidth,h=innerHeight,S=Math.min(w*.43,h*.455),x=w/2,y=h*(w<=h?.38:.465)
 pen.clearRect(0,0,w,h)
 for(let j=0;j<2;j++){
 let bx=x+(j?1:-1)*Math.min(.32*w,.426*h),by=(.206+j*.06)*h+sin(t+j)*5,r=.042*Math.min(w,h)
 line('#704435',2,bx-.52*r,by,bx-.23*r,by+1.7*r)
 line('#704435',2,bx+.52*r,by,bx+.23*r,by+1.7*r)
 oval(bx,by,r,1.16*r,j?'#fe8b23':'#f54375')
 oval(bx,by,r*.64,r*1.16,'#fff6d9')
 oval(bx,by,r*.32,r*1.16,j?'#fe8b23':'#f54375')
 pen.fillStyle='#955526';pen.fillRect(bx-.27*r,by+r*1.6,r*.54,r*.38)
}
 for(let i=0;i<17;i++){
 let X=i*w/16
 oval(X,h*.68+sin(i*7)*h*.075,w*.124,h*.24,'#50c3a3')
 oval(X,h*.89,w*.14,h*(.21+.1*cos(i*5)),i%2?'#126d51':'#159363')
 }
 for(let s of [-1,1])for(let j=0;j<9;j++)oval(x+s*(S*.75+j*w/23),y+S*.52,.25*S,.49*S,j%2?'#0b8862':'#87d349',j*2.4)
 for(let [o,r,c] of [[.7,.84,'#754439'],[.59,.88,'#349a3c'],[.52,.84,'#cee858'],[.53,.29,'#8fbc40']])oval(x,y+S*o,r*S,r*S*.25,c)
 mascot(data,x,y+sin(t*2)*3,S,.6*sin(t*2))
}

function paintCourse(v,eye){
 const {x,y,z,dist,sx,sz,f,pitch}=eye,{w,h}=v,g=game,a=g.elapsed,p=g.players[v.id]
 const c=cos(pitch),s=sin(pitch),items=[],horizon=h/2-f*s/c
 pen.save();pen.translate(v.x,v.y);pen.beginPath();pen.rect(0,0,w,h);pen.clip()
 let skyFill=pen.createLinearGradient(0,0,0,h*.8)
 let night=[4,5,6,9].includes(g.map)
 skyFill.addColorStop(0,night?'#27135a':'#21bdfb');skyFill.addColorStop(.54,night?'#eb78c6':'#fffac5');skyFill.addColorStop(1,night?'#5739ac':'#57cfcd')
 pen.fillStyle=skyFill;pen.fillRect(0,0,w,h)
 for(let j=-1;j<11;j++){
  let xx=w*((j-.5*sx)/9)
  oval(xx,horizon+h*.17,w*.179,h*(.16+.043*cos(4*j)),night?'#813ebc':'#39bca6')
  oval(xx,horizon+h*.24,w*.14,h*(.18+.056*sin(6*j)),night?'#572887':'#138cab')
  oval(xx,horizon+h*.04*sin(4*j)-.1*h,w*.07,h*.028,'#fffffaab')
 }
 function local(u,b,k=0){
  let dx=u+curve(b)-x,dz=b-z,depth=dist+dx*sx+dz*sz
  return [dx*sz-dz*sx,(y-k)*c-depth*s,depth*c+(y-k)*s]
 }
 function proj(m){let r=f/m[2];return [w*.5+m[0]*r,h*.5+m[1]*r,r]}
 const at=(u,b,k=0)=>proj(local(u,b,k))
 function surface(col,pts){
  let xy=[],start=pts.at(-1),near=.32
  for(let end of pts){
   if((end[2]<near)!==(start[2]<near)){
    let k=(near-start[2])/(end[2]-start[2])
    xy.push(w*.5+f*(start[0]+k*(end[0]-start[0]))/near,h*.5+f*(start[1]+k*(end[1]-start[1]))/near)
   }
   if(end[2]>=near)xy.push(w*.5+end[0]*f/end[2],h*.5+end[1]*f/end[2])
   start=end
  }
  if(xy.length>=6)poly(col,...xy)
 }
 function rect(col,u,b,W,L,k=0,angle=0){
  let ca=cos(angle)*W*.5,sa=sin(angle)*W*.5,ca2=cos(angle)*L*.5,sa2=sin(angle)*L*.5
  surface(col,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>local(u+i*ca-j*sa2,b+i*sa+j*ca2,k)))
 }
 function circle(col,u,b,r,k=0){
  surface(col,Array.from({length:32},(_,i)=>local(u+cos(i*PI/16)*r,b+sin(i*PI/16)*r,k)))
 }
 function add(u,b,fn,offset=0){
  let depth=local(u,b)[2]
  if(depth>.9&&depth<85)items.push([depth+offset,fn])
 }
 function wall(col,edge,u,b,width,height,lift=0,angle=0){
  let dx=cos(angle)*width*.5,dz=sin(angle)*width*.5
  let cuts=Math.ceil(width/1.4)
  for(let j=0;j<cuts;j++){
   let n=(2*j+1)/cuts-1,xx=u+n*dx,zz=b+n*dz
   add(xx,zz,()=>surface(j%2&&edge?edge:col,[[-1,0],[1,0],[1,1],[-1,1]].map(([sg,r])=>local(xx+sg*dx/cuts,zz+sg*dz/cuts,lift+r*height))))
  }
 }
 let pal=palettes[g.map]
 if(g.arena){
  for(let i=0;i<6;i++)circle(pal[i%2],0,0,11.82-2*i)
  for(let i=0;i<40;i++)rect(i%2?gold:white,11.48*sin(i*PI/20),11.48*cos(i*PI/20),1.86,.49,.03,-i*PI/20)
 }else{
  for(let j=-12;j<g.length+10;j+=6){
   if(abs(j-z)>86)continue
   rect(pal[j%12?0:1],0,j,24,6.04)
   for(let side of [-1,1]){
    rect(j%12?white:pal[2],side*11.82,j,.42,6.05)
    rect('#ffffffac',side*6,j,.11,2,.012)
    if(j%18===0)add(side*12.4,j,()=>{
     let [tx,ty,r]=at(side*12.4,j)
     line(white,r*.1,tx,ty,tx,ty-r*3.6);poly(side===1?pink:gold,tx,ty-r*3.6,tx+side*r*1.5,ty-r*3,tx,ty-r*2.4)
    })
   }
  }
  for(let zone of g.zones){
   let {x:u,z:b,w:W,len:L,kind}=zone
   rect(kind==='pond'?'#23b9ec':kind==='taffy'?'#a446ac':'#f69036',u,b,W,L)
   if(kind==='pond')for(let side of [-1,1])for(let j=-4;j<=4;j++)rect(j%2?'#bd7644':'#eaac61',4.85*side,b+1.32*j,4.36,1.32)
   if(kind==='wind')for(let j=-3;j<=3;j++)for(let r of [-1,1])rect(white,j*3,b+r*.5,1.65,.22,.02,-zone.dir*r*.69)
  }
  for(let pad of g.pads){
   rect(pad.launch?'#00caff':'#08c487',pad.x,pad.z,pad.launch?6:3.6,3,.04)
   for(let side of [-1,1])for(let j of [-.74,.6])rect('#fbff8c',pad.x+.58*side,pad.z+j,1.6,.34,.07,-side*.56)
  }
  for(let i=0;i<24;i++)for(let j=0;j<2;j++)rect((i+j)%2?white:ink,i-11.5,g.length+j,1.01,1.01)
  for(let side of [-1,1])wall(pink,null,11.65*side,g.length,.7,5)
  wall(ink,white,0,g.length,24,1,5)
 }
 for(let b of g.haz){
  let [u,k,r,ph]=sim.obstacle(b,g)
  if(b.kind==='tile'){
   let key=ph>4.3||ph<2.1?0:ph<3.45?1:2
   rect(['#34386d','#ffbb14','#ff2846'][key],u,k,3.87,3.87,.05)
   if(key){rect(white,u,k+.37,.41,1.38,.08);rect(white,u,k-.88,.4,.45,.08)}
  }else if(b.kind==='gap'){
   rect('#f02b85',u,k,24,4.5,.03)
   for(let j=-11;j<=11;j+=2)rect('#ffaaea',j,k,.45,3.9,.04,.35)
  }else if(b.kind==='gate'){
   rect(ph<1.5?'#22dc90':ph<2.14?gold:'#ff263b',u,k,b.w,1.6,.05)
   if(local(u,k)[2]<dist-.35)continue
   let lift=5*Math.min(1,Math.max(0,(2.24-ph)*3.8),ph*4)
   wall('#552998',null,u,k,b.w,3.6,lift)
   add(u,k,()=>{
    for(let side of [-1,1]){
     let [xx,yy,R]=at(u+side*1.35,k,2.15+lift)
     if(R>0){oval(xx,yy,.6*R,.65*R,white);oval(xx,yy,.24*R,.3*R,ink)}
    }
   },-.15)
  }else if(b.kind==='meteor'||b.kind==='ball'||b.kind==='cannon'){
   let meteor=b.kind==='meteor'
   if(meteor&&(ph<.94||ph>3.6||a<0))continue
   if(meteor){circle('#ff3062aa',u,k,2.65);circle('#ff4e10',u,k,2.65*Math.min(1,(ph-.9)/2.1))}
   if(!meteor&&local(u,k)[2]<dist-.3)continue
   add(u,k,()=>{
    let [xx,yy,R]=at(u,k,meteor?1.1+Math.max(0,3-ph)*8:1.46)
    if(R<=0)return
    let radius=R*(meteor?1.2:b.kind==='cannon'?1.47:1.65)
    oval(xx,yy,radius,radius,meteor?'#fa6220':b.kind==='cannon'?'#28223d':pink)
    if(b.kind==='ball')oval(xx,yy,radius,.24*radius,white)
    oval(xx-.26*radius,yy-.52*radius,.3*radius,.2*radius,'#ffffff88')
   })
  }else if(b.kind!=='block'||local(u,k)[2]>=dist-.35){
   wall(b.kind==='block'?blue:b.kind==='wave'?'#ff6328':pink,'#fff3f3',u,k,b.w,b.h,0,r)
   if(b.kind==='bar')add(u,k,()=>{let [xx,yy,R]=at(u,k,.91);if(R>0)oval(xx,yy,R*.63,R*.63,gold)},-.26)
  }
 }
 for(let star of g.stars)if(a<0||a>=star.ready)add(star.x,star.z,()=>{
  let [xx,yy,R]=at(star.x,star.z,1.04+.12*sin(t*3)),pts=[]
  for(let j=0;j<10;j++){let r=(j%2?.31:.65)*R;pts.push(xx+sin(j*PI/5)*r,yy-cos(j*PI/5)*r)}
  poly('#ffd41a',...pts);pen.strokeStyle='#fffead';pen.lineWidth=R*.074;pen.stroke()
 })
 g.players.forEach((q,i)=>{
  if(!q.lives)return
  let rel=local(q.x,q.z)
  if(i!==v.id&&rel[2]<dist-.18&&abs(rel[0])<.8)return
  add(q.x,q.z,()=>{
   let [xx,yy,R]=at(q.x,q.z,q.y),[bx,by,br]=at(q.x,q.z)
   if(R<=0||xx< -R||xx>w+R)return
   oval(bx,by,.43*br,.135*br,'#16345666')
   if(q.fly||q.boost)line(aqua,.14*R,xx,yy,bx,by+.44*br)
   mascot(q,xx,yy-.69*R,R*1.53,q.running?sin(t*16+i):0,cos(q.facing+looks[v.slot].yaw)<0)
   if(!q.bot){
    let size=clampView(h*.028,10,18)
    pen.textAlign='center';pen.font=size+'px pop, sans-serif';pen.lineWidth=3;pen.strokeStyle=ink;pen.fillStyle=i===v.id?'#ffea45':white
    let label=duo?'P'+(i+1):i===idx?'YOU':q.name
    pen.strokeText(label,xx,yy-1.67*R);pen.fillText(label,xx,yy-1.67*R)
   }
  })
 })
 for(let f of g.fx)if(f.pulse)circle('#ed44ff77',f.x,f.z,8*(1-f.time/.44))
 else{let A=at(f.x,f.z,f.y+.8),B=at(f.X,f.Z,f.Y+.8);if(A[2]>0&&B[2]>0)line('#ffe233',5,A[0],A[1],B[0],B[1])}
 for(let [,paint] of items.sort((a,b)=>b[0]-a[0]))paint()
 pen.restore()
}

const wingNames=['Classic','Nimbus','Comet','Dragon']
const $=id=>document.getElementById(id),T=THREE,scene=new T.Scene,cam=new T.PerspectiveCamera(49,1,.1,500)
let renderer,flat=false
try{if(new URLSearchParams(location.search).has("lite"))throw Error("Lite mode");renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch(e){flat=true}
function switchFlat(){
 if(flat)return
 flat=true;renderer.domElement.remove();$('labels').replaceChildren();useCanvas()
}
if(flat)sheet.hidden=false
else{renderer.domElement.addEventListener('webglcontextlost',switchFlat);$('cosmos').after(renderer.domElement)}
let data={avatar:0,color:0,ears:true,cash:100,xp:0,owned:4,claim:0,quality:1.5,audio:true,wins:0}
try{Object.assign(data,JSON.parse(localStorage.cloudcup))}catch{}
function save(){try{localStorage.cloudcup=JSON.stringify(data)}catch{}$('stats').innerHTML='🏆 '+data.wins+'　'+coin+data.cash}
if(!data.vineEdition){data.wing=0;data.vineEdition=true}data.wing??=0
const coin='<span class=coin>★</span> ';save()
let sound
function beep(f){if(!data.audio)return;try{sound??=new AudioContext;let o=sound.createOscillator(),g=sound.createGain();o.frequency.value=f;o.connect(g);g.connect(sound.destination);g.gain.setValueAtTime(.07,sound.currentTime);g.gain.exponentialRampToValueAtTime(.001,sound.currentTime+.19);o.start();o.stop(sound.currentTime+.2)}catch{}}
const {sin,cos,PI,abs,random}=Math,colors=['#ff6718','#37e7af','#ff4990','#825bff','#ffe22a','#243464','#18bcff','#ff3049','#fffbec','#79ff1b'],names=['Ember','Mint','Berry','Iris','Solar','Midnight','Glacier','Cherry','Cloud','Volt']
function group(parent){let g=new T.Group;parent.add(g);return g}
const stage=group(scene),track=group(scene),sky=group(scene),sphere=new T.SphereGeometry(1,18,12),cube=new T.BoxGeometry,disc=new T.CylinderGeometry(1,1,1,48),cone=new T.ConeGeometry(1,1,5),mats={}
function part(g,geo,c,x,y,z,a,b=a,d=a){
let m=new T.Mesh(geo,mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.48}));g.add(m);m.position.set(x,y,z);m.scale.set(a,b,d);return m}
const white='#fffefa',ink='#172149',pink='#ff2878',blue='#3850dc',gold='#ffbf16'
scene.add(new T.HemisphereLight(0xfffaff,0xb3beff,1.92))
let sun=new T.DirectionalLight(0xffefd3,2.2);sun.position.set(-5,9,5);scene.add(sun)
scene.fog=new T.Fog(0x99e9ff,32,92)
const families=['Crew','On duty','Legends','Orbit','Sports','Festival']
const cast=[
'Remix','Nia','Miles','Sunny','Zip','Rox',
'Soufflé','Blaze','Skipper','Rivet','Scout','Ace',
'Regal','Stardust','Steel','Jingles','Fjord','Ruby',
'Moonwalk','Bolt','Nitro','Nova','Pixel','Abyss',
'Powder','Puck','Knockout','Rally','Huddle','Kickflip',
'Fiesta','Bunny Hop','Dusty','Hocus','Captain','Sphinx'
]
const accent=['#36dfcf','#ffba13','#39efc5','#ffdf23','#82f9ff','#ec49ab','#d92a35','#ffe549','#ffcb21','#ffcd24','#995126','#ff765e','#ffcc24','#ffdd22','#e84336','#05dbcf','#ff922b','#ffe155','#4698ff','#fb4562','#54fcfb','#68ffb5','#ff51a4','#ffd93c','#40e1ef','#56cbea','#f04141','#96dc28','#fffafa','#ffd528','#ff60ae','#ffa4cc','#ffbe28','#bf3966','#e54a25','#19c9de']
const uniforms=[
 '#ff6718','#38cedf','#8131bd','#e34262','#ee8b22','#321e5a',
 '#fff8e8','#c32930','#193672','#ffc20a','#3f8257','#743d2d',
 '#c9194c','#462ab5','#7a92ab','#c83c82','#613f28','#cc253c',
 '#fdfeff','#637c96','#173355','#9a47bf','#312744','#129589',
 '#2280c9','#20387a','#161a38','#eeeeea','#bc2638','#4f29bb',
 '#00a88e','#fce4f0','#945435','#711897','#203967','#0f7385'
]
const tones=['#ba643a','#794132','#562f25','#ed9f68','#a25433','#ffb988','#754132','#c8784a','#482424','#eea47a','#a35631','#f7b484']
const editions=['Classic','Glacier','Inferno']
for(let e=1;e<=2;e++)for(let j=0;j<36;j++){
 cast.push((e===1?'Ice ':'Ember ')+cast[j])
 uniforms.push((e===1?['#2456bd','#6ee7ff','#7942d4','#145390']:['#271630','#cc243c','#ff6e15','#712147'])[j%4])
 accent.push(e===1?'#9dffff':'#ffd832')
}
const skinOf=(i,c)=>[4,18,19,20,21,23].includes(i%36)?c:tones[i%tones.length]
const black='#1c1a30',steel='#9bb4cb',cream='#fff5d7',red='#e73042',aqua='#3cebd9',purple='#7445cc',brown='#954f32'
const hairOf=i=>['#241832','#201729','#22162c','#632b20','#603225','#4f2369'][i%6]
const ringGeo=new T.TorusGeometry(1,.021,8,80)
if(!Number.isInteger(data.avatar)||!cast[data.avatar])data.avatar=0
function equipment(i,c,ears){
 const orig=i,ed=Math.floor(i/36),a=accent[orig],hair=hairOf(i),parts=[];i%=36
 // Each piece is shared by the WebGL model and the canvas view.
 const shape=k=>(col,x,y,z,w,h=w,d=w,r=0)=>parts.push([k,col,x,y,z,w,h,d,r])
 const o=shape('o'),b=shape('b'),pin=shape('p'),band=shape('d')
 const pair=fn=>{fn(-1);fn(1)}
 const brim=(color,w=.73,y=.32)=>band(color,0,y,0,w,.087,w*.92)
 const dome=(color,y=.37)=>o(color,0,y,-.055,.634,.349,.567)
 const jewel=(color,y=.348)=>o(color,0,y,.598,.116,.116,.063)
 const buttons=(color)=>pair(s=>o(color,.586*s,.016,-.012,.14,.192,.18))
 const fins=(color,h=.55)=>pair(s=>pin(color,s*.46,.54,0,.178,h,.165,-s*.47))
 const peak=(color,y=.324)=>o(color,.025,y,.392,.638,.063,.478)
 const stripe=(color,y=.307)=>band(color,0,y,-.03,.615,.113,.556)
 const cap=color=>{dome(color);stripe(color);peak(color)}
 const curls=()=>{dome(hair);for(let j=0;j<10;j++)o(hair,.49*cos(j*.63),.328+.044*sin(j*5),.39*sin(j*.63),.17)}
 const puff=(color,x,y,r)=>o(color,x,y,0,r)
 const visor=color=>{o(ink,0,.028,.272,.569,.376,.322);o(color,0,.29,.472,.388,.034,.089)}
 switch(i){
 case 0:
 curls();stripe(ink,.262);buttons(ink)
 pair(s=>{o(a,.678*s,.017,0,.102,.163,.148);o(cream,.751*s,.017,0,.046,.085,.075)})
 o(c,0,.585,-.027,.516,.173,.415);break
 case 1:
 curls();pair(s=>{puff(gold,s*.42,.405,.21);for(let j=0;j<7;j++)o(hair,s*(.58+.11*cos(j)),.56+.13*sin(j),.13*cos(j*3),.252);puff(gold,.588*s,-.148,.054)})
 break
 case 2:curls();stripe(a,.245);pair(s=>b(a,s*.548,.25,-.38,.14,.11,.4));break
 case 3:cap(c);peak(a,.297);puff(c,0,.722,.075);break
 case 4:visor(a);if(ears)fins(c,.67);break
 case 5:dome(hair);pair(s=>o(hair,s*.501,.027,-.25,.196,.55,.26));o(a,-.29,.42,.345,.224,.124,.134,.45);buttons(c);break
 case 6:band(cream,0,.525,0,.53,.492,.498);stripe(white)
 for(let j=-2;j<=2;j++)o(white,j*.221,.806-.045*j*j,0,.293,.269,.412)
 break
 case 7:dome(red);brim(red);b(gold,0,.599,0,.148,.23,.827);b(ink,0,.395,.583,.28,.29,.085);jewel(gold,.41);break
 case 8:dome(white,.405);stripe(ink);peak(ink,.278);jewel(a,.401);break
 case 9:dome(a);brim(a,.679);for(let j=-1;j<=1;j++)b('#eca108',j*.196,.62,0,.102,.2,.73);break
 case 10:dome(brown);brim('#c68d54',.801);stripe('#412837',.389);puff(brown,0,.707,.072);break
 case 11:dome(brown);buttons(brown);pair(s=>{o(gold,.245*s,.437,.458,.212,.15,.13);o('#277d91',.245*s,.437,.538,.161,.105,.081)});break
 case 12:dome(hair);band(gold,0,.437,0,.558,.24,.523)
 for(let j=0;j<8;j++){let x=sin(j*PI/4)*.462,z=cos(j*PI/4)*.462;pin(gold,x,.672,z,.154,.41,.135);o(j%2?red:aqua,x,.868,z,.058)}
 jewel(red,.426);break
 case 13:brim(purple,.83);pin(purple,.025,.694,-.033,.568,1.061,.531,-.167);stripe(ink,.398);o(gold,.137,1.197,0,.097);jewel(gold);break
 case 14:dome(steel);stripe(ink);buttons(steel);o(a,0,.674,-.169,.103,.247,.565);b(steel,0,.213,.55,.076,.253,.085);break
 case 15:dome(purple);stripe(gold)
 for(let j=-1;j<=1;j++){pin([red,a,pink][j+1],j*.424,.6,0,.213,.65,.25,-j*.82);puff(gold,.667*j,j?.81:.96,.103)}
 break
 case 16:dome(steel);stripe('#8e5239');pair(s=>{o(cream,.594*s,.38,0,.292,.127,.127,s*.39);pin(cream,s*.828,.592,0,.126,.425,.126,-s*.26);o('#db6f21',s*.462,-.272,0,.128,.287,.135)});break
 case 17:band(red,0,.629,0,.52,.756,.5);brim(ink,.644);brim(gold,.52,.906);jewel(gold,.56);break
 case 18:o(white,0,.095,-.136,.69,.709,.596);visor(a);buttons(white);pair(s=>b(a,.673*s,.04,0,.122,.234,.205));break
 case 19:b(steel,0,.101,-.063,1.21,1.02,1.041);b(ink,0,.011,.468,1.064,.523,.075);buttons(a);band(ink,0,.777,0,.046,.375,.046);puff(red,0,.969,.115);break
 case 20:o(c,0,.073,-.1,.676,.668,.65);visor(a);stripe(a);b(white,0,.61,-.05,.173,.218,.7);buttons(black);break
 case 21:visor(a);dome('#46268b');pair(s=>{band(purple,.343*s,.672,0,.051,.546,.051,-s*.46);puff(a,.47*s,.91,.123)});buttons(a);break
 case 22:dome(black);for(let j=-2;j<=2;j++)b(j%2?a:aqua,.165*j,.706-.094*abs(j),0,.148,.41,.312);buttons(a);break
 case 23:o('#d58331',0,.077,-.093,.712,.683,.614);visor(a);buttons(gold);band(ink,0,.763,0,.181,.158,.181);brim(gold,.224,.842);break
 case 24:dome('#365ac7',.448);stripe(a);puff(white,0,.84,.168);b(ink,0,.404,.503,.928,.211,.163);b('#66ddff',0,.427,.596,.665,.107,.036);break
 case 25:dome(white);stripe(a);buttons(ink);pair(s=>b(white,s*.486,.03,.277,.093,.553,.128));for(let j=0;j<2;j++)b(steel,0,-.166-j*.114,.545,.999,.041,.062);break
 case 26:dome(red);stripe(white,.313);buttons(red);pair(s=>o(red,s*.462,-.174,.313,.132,.206,.128));break
 case 27:curls();stripe('#b6ef32');peak(white,.32);break
 case 28:dome(c);buttons(white);b(white,0,.558,0,.157,.321,.944);stripe(white);b(steel,0,-.252,.562,1.028,.06,.04);break
 case 29:dome(black,.428);stripe(a);peak(black,.27);pair(s=>o(white,s*.312,.497,.408,.079,.079,.06));break
 case 30:curls();pin('#fa488f',-.064,.815,0,.402,.839,.398,.246);puff(gold,-.17,1.219,.115);band(aqua,0,.599,0,.375,.099,.37);break
 case 31:dome(white);pair(s=>{o(white,s*.268,.751,0,.147,.511,.132,-s*.202);o(a,s*.278,.828,.09,.079,.332,.058,-s*.202)});break
 case 32:band(brown,0,.517,0,.538,.526,.514);brim(brown,.884);stripe('#532b26',.421);jewel(gold,.418);break
 case 33:brim(black,.728);band(black,0,.639,0,.475,.727,.465);band(a,0,.469,0,.484,.148,.474);brim(black,.514,1.017);break
 case 34:dome(black);stripe(red);o(ink,0,.483,.368,.798,.268,.18);jewel(gold,.502);o(white,-.527,.731,.117,.09,.396,.12,.65);break
 case 35:dome(gold);stripe('#127497');pair(s=>{b(gold,s*.546,-.069,-.111,.224,.895,.552,s*.176);for(let j=0;j<3;j++)b('#087998',s*(.54+j*.043),.192-j*.233,-.063,.234,.077,.572,s*.176)});jewel(red,.346)
 }
 if(ed){
  let ice=ed===1,trim=ice?'#8dffff':'#ffd238',metal=ice?'#287ed2':'#be263e'
  for(let q of parts)if(q[1]!==hair&&q[1]!==ink&&q[1]!==black){
    q[1]=q[1]===white||q[1]===gold||q[1]===a?trim:q[2]<0?uniforms[orig]:metal
  }
  pair(s=>{
    if(ice){
      for(let j=0;j<3;j++)pin(j%2?'#5398ff':trim,(.72+.067*j)*s,.15+.16*j,-.14,.124,.59-.12*j,.147,-s*(1.42-j*.38))
      o('#eaffff',s*.602,.055,.107,.123)
    }else{
      o('#561235',s*.596,.124,-.085,.172,.183,.191)
      o('#f94715',s*.729,.231,-.08,.137,.236,.126,-s*.68)
      pin(trim,s*.858,.474,-.085,.112,.4,.124,-s*.14)
    }
  })
 }
 return parts
}

const leafGeo=new T.SphereGeometry(1,10,7)
function runner(parent,i){
 let root=group(parent),body=group(root),r={root,body,legs:[],arms:[]}
 dress(r,{color:i,ears:true,wing:0,avatar:i%cast.length})
 return r
}
function dress(r,d=data){
 const outfit=d.avatar??data.avatar,id=outfit%36,ed=Math.floor(outfit/36),shirt=colors[d.color],skin=skinOf(id,shirt),a=accent[outfit],family=Math.floor(id/6)
 const stamp=[outfit,d.color,d.ears,d.wing].join('_')
 if(stamp===r.stamp)return
 r.stamp=stamp
 setWings(r,d.wing??0)
 if(r.rig)r.rig.scale.set(.68,.8,.8)
 r.body.clear();r.arms=[];r.legs=[]
 let body=r.body
 const ball=(c,...args)=>part(body,sphere,c,...args)
 ball(outfit===0?shirt:uniforms[outfit],0,1.12,0,.375,.56,.303)
 if(id>0)ball(shirt,0,.915,0,.365,.086,.302)
 ball(ink,0,.81,0,.37,.23,.31)
 ball(a,0,1.39,0,.39,.088,.333)
 ball(skin,0,1.59,0,.19,.3,.18)
 if(ed){
 for(let s of [-1,1]){
  ball(a,.362*s,1.326,0,.193,.122,.261)
  for(let j=0;j<3;j++)part(body,cone,j%2?a:ed===1?'#40aefa':'#fa4411',s*(.225+.118*j),1.18+.124*j,-.314,.173,.77,.142,-s*(.54+.14*j))
 }
 }
 if(family===0){
  part(body,cube,white,0,1.142,.291,.122,.315,.034).rotation.z=-.51
  ball(a,0,1.147,-.235,.282,.336,.132)
 }
 if(family===1){
  ball([white,red,ink,gold,'#794f29',brown][id-6],0,1.165,-.047,.396,.354,.339)
  for(let j=0;j<2;j++)ball(a,0,1.24-j*.153,.311,.048)
  for(let s of [-1,1])ball(cream,s*.23,1.279,.226,.064,.138,.056).rotation.z=s*.49
 }
 if(family===2||id===33||id===35){
  part(body,cube,[purple,'#2e1b7b',red,'#662b9c',brown,red][id-12]||ink,0,.942,-.338,.788,.926,.088).rotation.x=.19
  ball(gold,0,1.372,.328,.122)
  ball(a,0,1.372,.407,.068)
 }
 if(family===3){
  let shell=[white,steel,ink,purple,ink,'#b57537'][id-18]
  part(body,cube,shell,0,1.094,-.285,.611,.616,.276)
  for(let j=0;j<3;j++)part(body,cube,a,0,.939+.154*j,-.43,.391,.061,.051)
  ball(shell,0,1.295,0,.444,.191,.308)
  ball(a,0,1.228,.296,.112)
 }
 if(family===4){
  for(let s of [-1,1])part(body,cube,white,s*.078,1.138,.296,.069,.246,.04)
  ball(a,0,1.042,-.027,.391,.057,.33)
 }
 if(family===5){
  for(let s of [-1,1])ball(a,.112*s,1.322,.303,.137,.095,.041).rotation.z=.55*s
  ball(ink,0,1.322,.36,.058)
  ball(a,0,.923,0,.379,.069,.308)
  if(id===31)ball(white,0,.78,-.33,.156)
 }
 let head=group(body);r.head=head;head.position.y=2.02;head.rotation.z=-.07
 function dot(c,...args){return part(head,sphere,c,...args)}
 dot(skin,0,0,0,.583,.564,.519)
 for(let [kind,col,x,y,z,w,h,l,rot] of equipment(outfit,shirt,d.ears))part(head,{o:sphere,p:cone,d:disc,b:cube}[kind],col,x,y,z,w,h,l).rotation.z=rot
 let masked=[4,18,19,20,21,23].includes(id)
 for(let s of [-1,1]){
 if(!masked)dot(skin,s*.551,-.06,0,.103,.145,.117)
 let z=masked?.575:.482
 dot(white,s*.196,.026,z,.158,s===1?.207:.183,.089)
 dot('#23172c',s*.17+.023,-.002,z+.074,.081,.118,.047)
 dot(white,s*.17+.003,.048,z+.114,.026)
 if(!masked)dot('#f98163',s*.34,-.124,.411,.079,.034,.022)
 let arm=group(body);r.arms.push(arm);arm.position.set(s*.31,1.285,0);arm.rotation.z=s*.455
 part(arm,disc,family===3?ink:skin,0,-.326,0,.085,.628,.084)
 part(arm,sphere,shirt,0,-.092,0,.124,.166,.14)
 if(family===1||family===3||family===4)part(arm,disc,a,0,-.482,0,.118,.103,.118)
 part(arm,sphere,id===26?red:family===3?a:skin,0,-.653,.035,.136,.158,.12).scale.multiplyScalar(id===26?1.49:1)
 let leg=group(body);leg.position.set(s*.162,.76,0);r.legs.push(leg)
 part(leg,disc,family===3?ink:skin,0,-.296,0,.101,.584,.094)
 part(leg,disc,white,0,-.45,0,.114,.2,.108)
 part(leg,sphere,shirt,0,-.594,.074,.152,.156,.254)
 part(leg,sphere,a,0,-.689,.074,.158,.067,.266)
 }
 dot(ink,0,-.198,masked?.56:.492,.118,.079,.032)
 dot('#ff738a',.014,-.235,masked?.583:.515,.067,.031,.017)
}

let hero=runner(stage,0)
dress(hero)
function grove(parent,x,y,z,k,front=false){
 let g=group(parent);g.position.set(x,y,z);g.scale.setScalar(k)
 for(let i=0;i<6;i++){
 let a=i*2.4,b=part(g,leafGeo,['#007f66','#34b951','#91cf34','#16a485'][i%4],.64*cos(a),.53+.36*sin(i*7),.52*sin(a),.36,1.04,.28)
 b.rotation.order='YXZ';b.rotation.y=-a;b.rotation.z=-.88-.42*cos(i*5)
 }
 if(front){
 for(let j=0;j<5;j++)part(g,leafGeo,'#ff6044',.208*cos(1.256*j),.875+.208*sin(1.256*j),.83,.142,.147,.11)
 part(g,leafGeo,gold,0,.88,.935,.123)
 }
 return g
}
const island=group(stage)
for(let [y,r,c,h] of [[-.65,2.03,'#603737',1.12],[-.265,2.135,'#91482a',.26],[-.155,2.17,'#42953c',.23],[-.077,2.165,'#98d934',.15],[.008,1.94,'#c1e86a',.03],[.025,.707,'#79b546',.037]])part(island,disc,c,0,y,0,r,h,r)
for(let i=0;i<32;i++){
 let a=i*.19635
 part(island,leafGeo,i%2?'#3eac42':'#83ce37',2.02*sin(a),-.205,2.02*cos(a),.24,.12,.48).rotation.set(.72,a,0,'YXZ')
 if(i%3===1)part(island,leafGeo,white,sin(a)*1.55,.045,cos(a)*1.55,.065,.041,.08)
}
for(let s of [-1,1]){
 grove(island,s*1.57,.02,-.33,.38,true)
 grove(island,s*2.61,-1.17,-.62,1.27,true)
 grove(island,s*3.45,-1.2,.43,1.27)
 for(let j=0;j<4;j++){
 let g=group(island);g.position.set(s*(3.94+j*3),-2,-5-j*1.8)
 part(g,disc,'#915134',0,2.56,0,.195,6,.214).rotation.z=s*.15
 for(let h=0;h<7;h++){
 let a=h*.897
 part(g,leafGeo,['#087c59','#70bc24','#159556'][h%3],-s*.42+cos(a),5.56+.36*sin(3*a),sin(a),1.56,.245,.538).rotation.set(0,-a,.21*cos(h*5),'YXZ')
 }
 }
}
const airships=[]
for(let [x,y,z,k,c] of [[-2.68,1.82,-7,.64,'#ff5478'],[3.34,1.76,-10,.72,'#ff9034'],[1.31,3.28,-6,.31,'#ac50e6']]){
 let g=group(sky);airships.push(g);g.position.set(x,y,z);g.userData.y=y;g.scale.setScalar(k)
 for(let j=0;j<12;j++){
  let a=j*PI/6
  part(g,sphere,j%2?c:'#fff8ce',.58*sin(a),.54,.58*cos(a),.452,1.071,.452)
 }
 part(g,cone,c,0,-.353,0,.8,1.07,.8).rotation.x=PI
 part(g,disc,'#ffb530',0,-.87,0,.216,.14,.216)
 for(let s of [-1,1])part(g,cube,ink,s*.174,-1.08,0,.039,.44,.039)
 part(g,disc,'#a05525',0,-1.36,0,.29,.33,.28)
 part(g,disc,'#fcc442',0,-1.23,0,.32,.1,.3)
}

const clouds=group(sky)
for(let j=0;j<12;j++){
 let x=(j-6)*5.3,y=.2+sin(j*2)*1.36
 part(clouds,sphere,'#49c8b5',x,-5,-21,5,6+y,5)
 for(let k=-1;k<=1;k++)part(clouds,sphere,'#fffce5',x+1.62*k,4.7+sin(j*1.5)*2,-26,2,1.25-k*k*.53,2)
}

function mergeStillObjects(root){
 root.updateMatrixWorld(true)
 let meshes=new Map()
 root.traverse(o=>{if(o.isMesh){if(!meshes.has(o.geometry))meshes.set(o.geometry,[]);meshes.get(o.geometry).push(o)}})
 let inv=root.matrixWorld.clone().invert()
 root.clear()
 for(let [geo,parts] of meshes){
  let mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.5}),parts.length)
  parts.forEach((o,j)=>{mesh.setMatrixAt(j,o.matrixWorld.clone().premultiply(inv));mesh.setColorAt(j,o.material.color)})
  mesh.frustumCulled=false;root.add(mesh)
 }
}
mergeStillObjects(island);mergeStillObjects(clouds)
airships.forEach(mergeStillObjects)
const icons={skins:'M12 0a6 6 0 1 0 .01 0M2 23v-3q0-6 10-6t10 6v3z',wing:'M1 2q16 3 21 12l-2 7-11-2-3-4 8 1-10-4-2-4 12 4L2 6Z',shop:'M3 10h18v11H3z M2 3h20l2 6H0z',suit:'M8 2q4 6 8 0l8 4-3 6-3-1v11H6V11l-3 1-3-6z',star:'M12 0l4 8 8 1-6 6 2 9-8-5-8 5 2-9-6-6 8-1z',help:'M12 0a12 12 0 1 0 .01 0M6.5 8c0-7 12-7 12 0 0 4-5 4-5 7h-3c0-5 4.5-5 4.5-7 0-3-5-3-5 0zM10 17h4v4h-4z',friends:'M8 2a4.5 4.5 0 1 0 .1 0M0 21v-3a8 6 0 0 1 16 0v3zM18 4a3.6 3.6 0 1 0 .1 0M16 13q8-2 8 7h-6q0-5-2-7'}
for(let b of document.querySelectorAll('[data-icon]'))b.innerHTML='<svg viewBox="0 0 24 24"><path fill="'+(b.dataset.icon==='star'?gold:white)+'" fill-rule="evenodd" d="'+icons[b.dataset.icon]+'"/></svg> '+b.innerText
const sim=engine(),maps=['Canopy Creek','Berry Blast','Sunset Rush','Wave Island','Disco Spin','Neon Circuit','Meteor Bay','Star Scramble','Cloud Crusher','Lava Lanes','Cannon Cove'],modesList=['Sky Cup',...maps]
const genre=i=>i===-1?'Cup':i===7?'Star hunt':sim.arenaMap(i)?'Survival':'Race'
let mode=data.stubleMap??data.vineMap??-1,soloAdmin=false,t=0,level=0,game,playing=false,paused=false,duo=false,room=null,socket=null,online=false,idx=0,keys={},resultOpen=false,fun=false,choice=0
data.suits??=names.map((_,i)=>i<data.owned)
for(let i=0;i<names.length;i++)data.suits[i]??=false
function dialog(title,html,close='Back',action='hide()',wide=false){
$('veil').hidden=false;$('panel').className=wide?'wide':''
$('panel').innerHTML='<h2>'+title+'</h2>'+html+(close?'<div><button class=gold onclick="'+action+'">'+close+'</button></div>':'');$('panel').scrollTop=0}
function hide(){$('veil').hidden=true;refresh()}
function refresh(){save();dress(hero);$('tag').innerText=cast[data.avatar]+'　·　Skins　›';$('modeText').innerHTML='<span><small>'+(mode<0?'Knockout · 32 runners':genre(mode)+' · Map')+'</small>'+modesList[mode+1]+'</span>';if($('art').dataset.map!==String(mode)){$('art').innerHTML=courseArt(mode);$('art').dataset.map=mode};$('admin').innerText=soloAdmin?'★ Admin':'Admin'}
refresh()
function btn(label,action,cls=''){return '<button class="'+cls+'" onclick="'+action+'">'+label+'</button>'}

function pick(i){mode=i;data.stubleMap=i;hide()}
const previews={}
function preview(i,wing=data.wing,avatar=data.avatar){if(flat)return flatPreview(i,wing,avatar)
let key=i+'-'+data.ears+'-'+wing+'-'+avatar
if(!previews[key]){
if(Object.keys(previews).length>145)delete previews[Object.keys(previews)[0]]
let c=document.createElement('canvas');c.width=220;c.height=220
for(let b of batches.values())b.visible=false;let was=sky.visible,context=c.getContext('2d'),rot=hero.body.rotation.y,py=hero.body.position.y
hero.body.rotation.y=-.32;hero.body.position.y=0
dress(hero,{color:i,ears:data.ears,wing,avatar});sky.visible=false
for(let child of stage.children)if(child!==hero.root)child.visible=false
let camera=new T.PerspectiveCamera(36,1,.1,40);camera.position.set(0,1.86,5.85);camera.lookAt(0,1.65,0)
renderer.setScissorTest(true);let sz=Math.min(220/renderer.getPixelRatio(),innerWidth,innerHeight)
renderer.setViewport(0,0,sz,sz);renderer.setScissor(0,0,sz,sz);renderer.render(scene,camera)
let edge=Math.floor(sz*renderer.getPixelRatio())
context.drawImage(renderer.domElement,0,renderer.domElement.height-edge,edge,edge,0,0,220,220)
renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)
stage.children.forEach(o=>o.visible=true);sky.visible=was;hero.body.rotation.y=rot;hero.body.position.y=py;dress(hero);previews[key]=c.toDataURL()
}
return previews[key]}
const price=[0,0,0,0,100,150,125,175,200,100]
function catalog(store,msg=''){
let cards=names.map((name,i)=>{
let owned=data.suits[i],label=i===data.color?'✓ Equipped':owned?'Equip':coin+price[i]
if(store?i<4:!owned)return ''
return '<div class=card style="background:radial-gradient(circle at 50% 40%,'+colors[i]+',#3b338f 80%)"><small>'+(owned?'OWNED':price[i]>=150?'EPIC':'RARE')+'</small><img src="'+preview(i)+'">'+name+btn(label,'selectSuit('+i+','+store+')',owned?'teal':'gold')+'</div>'
}).join('')
dialog(store?'Color shop':'My colors','<div>'+coin+data.cash+'　'+btn(store?'My colors':'Shop',store?'locker()':'shop()','pink')+'</div><small>'+(msg||(store?'Buy with race coins • Tap a price to review':'Choose a team color for '+cast[data.avatar]))+'</small>'+(store||data.avatar!==4?'':btn('Helmet • '+(data.ears?'Fox':'Orb'),'data.ears=!data.ears;refresh();locker()','purple'))+'<div class=grid>'+cards+'</div>','Done','hide()',true)}
function shop(){catalog(true)}
function locker(){catalog(false)}
function selectSuit(i,store){
if(data.suits[i]){data.color=i;beep(660);refresh();catalog(store);return}
let cost=price[i]
dialog(names[i],'<img style="height:27vh" src="'+preview(i)+'"><p>Balance　'+coin+data.cash+'</p>'+(cost>data.cash?'Earn '+(cost-data.cash)+' more coins by playing.':btn('Buy & equip • '+coin+cost,'buy('+i+')','teal')),'Shop','shop()')}
function buy(i){if(data.suits[i]||data.cash<price[i])return;data.cash-=price[i];data.suits[i]=true;selectSuit(i,true)}
function records(){dialog('Personal bests',maps.map((name,i)=>{let x=data.records?.[i];return '<div class=score>'+name+'<strong>'+(x==null||x===99?'—':i===7?x+' ★':sim.arenaMap(i)?x+' ♥':'#'+x)+'</strong></div>'}).join(''),'Back','passMenu()')}
function passMenu(){dialog('Sky Pass',btn('Personal bests','records()','purple')+'<p>'+data.xp+' XP • Level '+Math.floor(data.xp/100)+'</p><progress max=100 value="'+data.xp%100+'"></progress><p>Earn 50 coins every 100 XP.</p>'+(data.xp>=100*(data.claim+1)?btn('Claim 50 '+coin,'data.claim++;data.cash+=50;save();passMenu()','teal'):'Next reward in '+(100-data.xp%100)+' XP'))}
function switchView(){let u=new URL(location.href);if(flat)u.searchParams.delete('lite');else u.searchParams.set('lite','1');location.assign(u.href)}
function settings(){dialog('Settings',btn('Switch to '+(flat?'3D':'Lite'),'switchView()')+btn('Sound • '+(data.audio?'On':'Off'),'data.audio=!data.audio;save();settings()')+btn('Graphics • '+(data.quality===1?'Fast':'High'),'data.quality=data.quality===1?1.5:1;resize();save();settings()'))}
function help(){dialog('How to play','<p>Race • Move with WASD, arrows or the joystick. Use the wooden bridges to avoid slow water. Dodge purple syrup and watch for crosswinds. Collect three stars to activate a speed shield. On Neon Circuit, jump the pink plasma or use cyan launch pads.</p><p>Survival • Move freely. Dodge spinning beams and waves for 35 seconds. Three hits and you’re out. Avoid the red meteor targets.</p><p>Star Scramble • First to 15 stars or highest score at 35s. Jump the bar to avoid losing a star.</p><p>WASD or arrows • Space to jump • Shift to dive<br>On touchscreens use the round buttons.</p><small>Drag the view to turn the camera. Scroll to zoom. C resets all cameras. Each local player has a separate view. Tap Skins for 36 runners in three editions. Sky Cup has three knockout races. Up to three players can share a keyboard.</small>')}
function adminMenu(net=false,msg=''){
if(!net&&soloAdmin)return dialog('Admin enabled','<p>F • Toggle flight<br>Q • Blast the nearest rival<br>E • Push everyone within 8 meters</p><small>Solo only • No rewards with powers</small>'+btn('Disable','soloAdmin=false;hide()','pink'))
dialog('Admin access','<small>'+(net?'Ask the room host for the powers key.':'Solo powers • Private rooms use a different key.')+'</small><input id=pin type=password placeholder="Enter code" maxlength=12><small>'+msg+'</small>'+btn('Unlock','unlock('+net+')','purple'),'Back',net?'roomView()':'hide()')
$('pin').onkeydown=e=>{if(e.key==='Enter')unlock(net)};$('pin').focus()
}
function unlock(net){let key=$('pin').value.trim().toUpperCase();if(net)send({type:'unlock',key});else if(key==='SKY42'){soloAdmin=true;refresh();adminMenu()}else adminMenu(false,'Incorrect code')}
function options(){return '<select id=choice onchange="choice=+this.value">'+maps.map((n,i)=>'<option value="'+i+'" '+(choice===i?'selected':'')+'>'+(genre(i))+' • '+n+'</option>').join('')+'</select>'}
const hosted=true
function nickname(){if($('nick')){data.name=$('nick').value.trim().replace(/[^a-zA-Z0-9 _-]/g,'').slice(0,12)||cast[data.avatar].slice(0,12);save()}}
function friends(){
 choice=Math.max(0,mode);resultOpen=false
 dialog('Play together','<div class=party>'+btn('One keyboard<small>2 or 3 players</small>','localFriends()','teal')+'</div><hr><h3>Private rooms</h3>'+(hosted?'<small>Up to 8 friends on separate devices</small><input id=nick maxlength=12 aria-label="Player name" placeholder="Nickname"><div>'+btn('Create room','createMenu()','gold')+btn('Join room','joinMenu()')+'</div>':'<p>For separate devices, start server.cjs from the multiplayer ZIP on one computer. Open the server address on each device to create or join a room.</p>'),'Back','hide()')
 if(hosted)$('nick').value=data.name||cast[data.avatar]
}

function localFriends(){choice=Math.max(0,mode);crew=[data.avatar,...[1,2,0].filter(i=>i!==data.avatar)].slice(0,3);localMenu()}function avatarMenu(slot=-1,tab,ed){
 let current=slot<0?data.avatar:crew[slot],tint=slot<0?data.color:(data.color+2*slot)%10,wing=slot<1?data.wing:0
 tab??=Math.floor(current%36/6);ed??=Math.floor(current/36)
 let tabs=(items,active,series)=>items.map((name,i)=>btn(name,'avatarMenu('+[slot,series?tab:i,series?i:ed].join(',')+')',active===i?series?['gold','teal','pink'][i]:'gold':'')).join('')
 let from=36*ed+6*tab
 let cards=cast.slice(from,from+6).map((name,i)=>{
  let n=from+i,shade=ed?ed===1?'#2456aa':'#b72d42':['#097966','#21628c','#7248a7','#263272','#bd4e47','#ad367a'][tab]
  return '<button class="skinTile '+(current===n?'wearing':'')+'" aria-pressed="'+(n===current)+'" onclick="equipSkin('+slot+','+n+')" style="--shade:'+shade+'"><img alt="" src="'+preview(tint,wing,n)+'"><span>'+(current===n?'✓ ':'')+name+'</span></button>'
 }).join('')
 dialog(slot<0?'Skins':'Player '+(slot+1)+' skins','<small>108 unlocked　·　Wearing '+cast[current]+'</small><div class="tabs series">'+tabs(editions,ed,true)+'</div><div class=tabs>'+tabs(families,tab,false)+'</div><div class=skins>'+cards+'</div>'+btn('Surprise me','equipSkin('+slot+',('+current+'+1+Math.floor(Math.random()*107))%108)','teal')+btn('Back',slot<0?'hide()':'localMenu()'),'','',true)
}

function equipSkin(slot,id){
 if(slot<0){data.avatar=id;hide()}
 else {crew[slot]=id;localMenu()}
}

let countLocal=2,crew=[data.avatar,1,2]
function localMenu(){
 let slots=crew.slice(0,countLocal).map((a,i)=>'<button onclick="swapRunner('+i+')"><img style="width:2.8em;display:block;margin:auto" src="'+preview((data.color+2*i)%10,i?0:data.wing,a)+'">P'+(i+1)+' · '+cast[a]+'</button>').join('')
 dialog('One keyboard',btn('2 players','countLocal=2;localMenu()',countLocal===2?'gold':'')+btn('3 players','countLocal=3;localMenu()',countLocal===3?'gold':'')+ '<div>'+slots+'</div><small>Tap a player to choose a skin</small>'+options()+'<div id=controls><small>Move / Jump / Dive</small><p>P1　WASD / Space / Left Shift</p><p>P2　Arrows / Enter / Right Shift</p>'+(countLocal===3?'<p>P3　IJKL / U / O</p>':'')+'</div>'+btn('Start','localStart()','teal'),'Back','friends()')
}
function swapRunner(i){avatarMenu(i)}
function localStart(){
 online=false;idx=0;duo=true
 let n=choice===7?8:sim.arenaMap(choice)?16:32
 begin(sim.create(choice,crew.slice(0,countLocal).map((avatar,i)=>({color:(data.color+i*2)%10,avatar,ears:data.ears,wing:i?0:data.wing,name:'P'+(i+1)})),n,n/2))
}
const joy={x:0,z:0,id:null}
function releaseStick(){joy.x=joy.z=0;joy.id=null;$('nub').style.transform='';move()}
function steer(e){
 if(joy.id!==e.pointerId)return
 let b=$('stick').getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5,m=Math.max(.3,Math.hypot(x,y))
 joy.x=Math.abs(x)<.045?0:x/m;joy.z=Math.abs(y)<.045?0:-y/m
 $('nub').style.transform='translate('+x/m*58+'%,'+y/m*58+'%)';move()
}
$('stick').onpointerdown=e=>{joy.id=e.pointerId;$('stick').setPointerCapture(e.pointerId);steer(e)}
$('stick').onpointermove=steer;$('stick').onlostpointercapture=releaseStick
function inputs(){
 let hit=(k)=>keys[k]?1:0
 let arrows={x:hit('ArrowRight')-hit('ArrowLeft'),z:hit('ArrowUp')-hit('ArrowDown')}
 let wasd={x:hit('KeyD')-hit('KeyA'),z:hit('KeyW')-hit('KeyS')}
 return [duo?wasd:{x:joy.x||wasd.x||arrows.x,z:joy.z||wasd.z||arrows.z},arrows,{x:hit('KeyL')-hit('KeyJ'),z:hit('KeyI')-hit('KeyK')}].map(viewInput)
}
const looks=Array.from({length:3},()=>({yaw:0,tilt:0,rise:0,lead:0,zoom:1}))
const clampView=(v,a,b)=>Math.min(b,Math.max(a,v))
const lookPointers=new Map()
function viewports(){
 const n=duo?countLocal:1,rows=innerHeight>innerWidth
 return Array.from({length:n},(_,i)=>{
  let d=rows?innerHeight:innerWidth,l=Math.round(d*i/n),r=Math.round(d*(i+1)/n)
  return {x:rows?0:l,y:rows?l:0,w:rows?innerWidth:r-l,h:rows?r-l:innerHeight,id:duo?i:idx,slot:i}
 })
}
function resetCam(){
 lookPointers.clear()
 looks.forEach(l=>Object.assign(l,{yaw:0,tilt:0,rise:0,lead:0,zoom:1}))
 if(playing)move()
}
function viewInput(v,i){
 let l=looks[i],c=cos(l.yaw),s=sin(l.yaw),d=Math.max(1,Math.hypot(v.x,v.z))
 return {x:(v.x*c+v.z*s)/d,z:(v.z*c-v.x*s)/d}
}
$('race').addEventListener('pointerdown',e=>{
 if(!playing||paused||e.target.closest('button,#stick,.pad'))return
 const v=viewports().find(v=>e.clientX>=v.x&&e.clientX<v.x+v.w&&e.clientY>=v.y&&e.clientY<v.y+v.h)
 if(v){lookPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,v});$('race').setPointerCapture(e.pointerId)}
})
$('race').addEventListener('pointermove',e=>{
 let a=lookPointers.get(e.pointerId)
 if(!a||!playing||paused)return
 let l=looks[a.v.slot];l.yaw+=(e.clientX-a.x)*3.9/Math.max(350,a.v.w)
 l.tilt=clampView(l.tilt+(e.clientY-a.y)*.65/a.v.h,-.108,.265)
 a.x=e.clientX;a.y=e.clientY;move()
})
$('race').addEventListener('lostpointercapture',e=>lookPointers.delete(e.pointerId))
$('race').addEventListener('wheel',e=>{
 if(!playing||paused)return
 e.preventDefault()
 let v=viewports().find(v=>e.clientX>=v.x&&e.clientX<v.x+v.w&&e.clientY>=v.y&&e.clientY<v.y+v.h)
 if(v){let l=looks[v.slot];l.zoom=clampView(l.zoom+e.deltaY*.001,.77,1.45)}
},{passive:false})
function chase(v,dt){
 const q=game.players[v.id],l=looks[v.slot],arena=game.arena,pos=flat?{x:q.x,y:q.y,z:-q.z}:bots[v.id].root.position
 const ease=1-Math.exp(-dt*10),sx=sin(l.yaw),sz=cos(l.yaw)
 l.rise+=((pos.y*.71)-l.rise)*ease
 l.lead+=((q.boost?.53:q.dash?.33:0)-l.lead)*ease
 let aspect=v.w/v.h,wide=clampView((1-aspect)*1.25,0,1)
 let dist=((arena?5.25:4.9)+wide*.77+l.lead)*l.zoom
 let pitch=(arena?.304:.154)+l.tilt
 let x=pos.x+curve(-pos.z),z=pos.z
 let y=(arena?3.92:2.69)*l.zoom+dist*l.tilt+l.rise
 cam.fov=59+wide*9+4*l.lead;cam.aspect=aspect;cam.updateProjectionMatrix()
 cam.position.set(x-sx*dist,y,z+sz*dist)
 cam.lookAt(x,y-Math.tan(pitch)*dist,z)
 cam.updateMatrixWorld()
 return {x,z:-z,y,sx,sz,dist,pitch,f:v.h/(2*Math.tan(cam.fov*PI/360))}
}
function drawViews(dt){
 let views=viewports(),split=duo
 $('views').hidden=!split
 if(split){
  const key=innerWidth+'-'+innerHeight+'-'+countLocal
  if($('views').dataset.key!==key){
   $('views').dataset.key=key
   $('views').innerHTML=views.map(v=>'<div style="left:'+v.x+'px;top:'+v.y+'px;width:'+v.w+'px;height:'+v.h+'px"><b></b></div>').join('')
  }
 }
 if(flat)pen.clearRect(0,0,innerWidth,innerHeight)
 else renderer.setScissorTest(split)
 for(let v of views){
  let eye=chase(v,dt)
  if(split){
   let p=game.players[v.id]
   $('views').children[v.slot].firstChild.textContent='P'+(v.slot+1)+(p.rank?' • #'+p.rank:!p.lives?' • Out':'')
  }
  if(flat){paintCourse(v,eye);continue}
  if(split){
   renderer.setViewport(v.x,innerHeight-v.y-v.h,v.w,v.h)
   renderer.setScissor(v.x,innerHeight-v.y-v.h,v.w,v.h)
  }
  syncTrack(eye,v.id)
  renderer.render(scene,cam)
  game.players.forEach((q,i)=>{
   let r=bots[i],el=r.label;if(!el||split&&i!==v.id)return
   tmp.copy(r.root.position);tmp.x+=curve(-tmp.z);tmp.y+=1.69;tmp.project(cam)
   el.hidden=!r.root.visible||!q.lives||tmp.z>1||tmp.z< -1||Math.abs(tmp.x)>.97||Math.abs(tmp.y)>.96
   el.textContent=(duo?'P'+(i+1):i===idx?'YOU':q.name)+(q.boost?' ⚡':q.fly?' ↑':'')
   el.style.left=(v.x+(tmp.x+1)*v.w/2)+'px';el.style.top=(v.y+(1-tmp.y)*v.h/2)+'px'
  })
 }
 if(!flat&&split){renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)}
}

let connectionAbort = null;
function nickname() {
  data.name = String($('nick')?.value || data.name || 'Runner').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,12) || 'Runner';
  save();
}
function createMenu() {
  nickname();
  dialog('Create online room','<label>Your nickname<input id=nick maxlength=12></label>'+options()+'<p><label><input style="width:auto" type=checkbox id=fun> Allow party powers</label></p><small>Optional powers work only inside this private game room. Powers rounds give no coins.</small>'+btn('Create room','connect(true)','teal'),'Back','friends()');
  $('nick').value=data.name||'';
}
function joinMenu() {
  nickname();
  dialog('Join online room','<label>Your nickname<input id=nick maxlength=12></label><label>Room code<input maxlength=5 id=code placeholder="ABCDE" autocomplete=off style="text-transform:uppercase;user-select:text"></label>'+btn('Join room','connect(false)','teal'),'Back','friends()');
  $('nick').value=data.name||'';$('code').focus();
  $('code').onkeydown=e=>{if(e.key==='Enter')connect(false);};
}
function send(m) { if(socket?.readyState===1)socket.send(JSON.stringify(m)); }
function disconnect() {
  connectionAbort?.abort();connectionAbort=null;
  const old=socket;socket=null;if(old)old.close();room=null;online=false;idx=0;
}
function failed(msg) { disconnect();lobby();dialog('Online play',msg,'Back','friends()'); }
async function wakeOnline(signal) {
  const config=window.WebgamesMultiplayer;
  if(!config?.enabled)throw Error('Online play is currently unavailable. Solo and one-keyboard play still work.');
  const deadline=Date.now()+90000;
  while(Date.now()<deadline&&!signal.aborted){
    const attempt=new AbortController(),timer=setTimeout(()=>attempt.abort(),12000),cancel=()=>attempt.abort();
    signal.addEventListener('abort',cancel,{once:true});
    try{const response=await fetch(new URL('/v1/stuble/wake',config.baseUrl),{signal:attempt.signal,cache:'no-store'});if(response.ok)return config.endpoint('stuble');}catch{}
    finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
    if(!signal.aborted)await new Promise(r=>setTimeout(r,1500));
  }
  throw Error('Online play did not respond. Please try again shortly.');
}
async function connect(host) {
  nickname();
  const code=$('code')?.value.trim().toUpperCase();
  if(!host&&!/^[A-Z2-9]{5}$/.test(code||'')){const note=document.createElement('small');note.textContent='Enter the five-character room code.';$('panel').append(note);return;}
  const info={type:host?'create':'join',name:data.name,avatar:data.avatar,color:data.color,ears:data.ears,wing:data.wing,map:choice,fun:!!$('fun')?.checked,code};
  disconnect();const controller=connectionAbort=new AbortController();
  dialog('Starting online play…','<small>The first connection can take about a minute. Keep this window open.</small>','Cancel','disconnect();friends()');
  let endpoint;
  try{endpoint=await wakeOnline(controller.signal);}catch(e){if(!controller.signal.aborted)failed(e.message);return;}
  if(controller.signal.aborted)return;
  const s=socket=new WebSocket(endpoint);
  const timeout=setTimeout(()=>{if(socket===s&&s.readyState!==1)failed('The online connection timed out. Try again.');},15000);
  s.onopen=()=>{clearTimeout(timeout);if(socket===s)send(info);};
  s.onerror=()=>{};
  s.onclose=()=>{clearTimeout(timeout);if(socket===s)failed('Connection lost. Your solo progress is saved. Create or join another room.');};
  s.onmessage=e=>{
    if(socket!==s)return;
    let m;try{m=JSON.parse(e.data);}catch{return;}
    if(m.type==='error')return failed(m.msg);
    if(m.type==='deny')return adminMenu(true,'Invalid key or too many attempts.');
    if(m.type==='room'){
      room=m;
      if($('inviteQr')&&!$('veil').hidden){$('inviteQr').nextElementSibling.textContent='Share this link with friends · '+m.users.length+' joined';return;}
      if(!playing&&!resultOpen&&(!$('pin')||room.users[room.id].admin))roomView();
    }
    if(m.type==='start'){idx=room.id;online=true;duo=false;begin(m.game);}
    if(m.type==='tick'&&playing){
      game.elapsed=m.t;game.finished=m.n;game.fx=m.fx;game.stars=m.stars;game.over=m.over;
      m.p.forEach((a,i)=>{const p=game.players[i];[p.x,p.z,p.y,p.stun,p.cool,p.dash,p.lives,p.rank,p.fly,p.immune,p.boost,p.gun,p.score,p.shield,p.facing,p.running,p.slide]=a;});
      if(game.over)result();
    }
  };
}
setInterval(()=>{if(online&&playing)move();},100);

function setWings(r,style){
if(r.style===style)return
r.style=style
if(!r.rig)r.rig=group(r.root)
r.rig.clear()
if(!style)return
for(let s of [-1,1]){
let g=group(r.rig);g.position.set(.25*s,1.1,-.33)
for(let j=0;j<3;j++){
let m=part(g,style===2?cube:sphere,[white,white,'#6bfbff','#6522b3'][style],s*(.85-j*.1),.42-j*.25,0,.68-j*.095,.145,.125)
m.rotation.z=s*(.61-j*.16)
if(style===2)m.scale.set(1.35-j*.22,.17,.17)
if(style===3){let tip=part(g,cone,pink,s*(1.4-j*.13),.79-j*.37,.02,.18,.56,.17);tip.rotation.z=-s*1.12}
}
part(g,sphere,style===3?pink:gold,.46*s,.18,.12,.17)
}}
function wingsMenu(){
dialog('Wing locker','<small>Pick your look • Wings are cosmetic</small><div class=grid style="grid-template-columns:1fr 1fr">'+wingNames.map((n,i)=>'<div class=card><img src="'+preview(data.color,i)+'">'+btn((i===data.wing?'✓ ':'')+n,'data.wing='+i+';refresh();wingsMenu()',data.wing===i?'gold':'teal')+'</div>').join('')+'</div>','Done','hide()',true)}
function courseArt(i){
 let sky=['#55bfff','#5fdffd','#ff8ad3','#ff854c','#69e3fa','#5222b9','#151854','#d95570','#734ed8','#54b6ff','#621c57','#20cecd'][i+1]
 let ground=['#36a6f1','#49b93e','#bf3f92','#d54833','#1280ac','#ad50ff','#3061bc','#8a244d','#4729b1','#83edff','#e53729','#0993b0'][i+1]
 let circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 let path=(d,c,more='')=>'<path d="'+d+'" fill="'+c+'" '+more+'/>'
 let art=path('M0 0H300V106H0Z',sky)+circle(226,27,20,i===5?'#fe39c9':'#fff596')
 let dots=''
 for(let j=0;j<12;j++)dots+=circle(j*29,45+12*sin(j*1.4),j%3===1?24:17,'#fff5')
 art+=dots+path('M0 57Q40 22 120 62Q220 17 300 52V108H0Z',ground)
 if(i===-1){
 for(let s of [-1,1]){
 art+='<g transform="translate(150,0) scale('+s+',1)">'
 art+=path('M18 61L150 83V106H35Z','#cc2c71')+path('M35 64L145 23L135 54L61 87Z','#ff488a')
 art+=path('M17 37H104L54 59L32 80L5 91Z','#2b4fa1')
 for(let j=0;j<6;j++)for(let k=0;k<2;k++)if((j+k)%2===0)art+=path('M'+(j*12+29)+' '+(k*12+39)+'h12v12h-12z','#fffce3')
 art+=path('M20 16H48Q49 48 18 47','none','stroke="#ffe15a" stroke-width="7"')+'</g>'
 }
 art+=path('M116 9H184Q183 54 157 59L159 72H169L176 82H124L131 72H141L143 59Q116 53 116 9','#ffb31c')
 art+=path('M116 9H157L143 57Q116 51 116 9','#ffe348')+path('M114 8H186V16H114ZM126 74H174L178 83H122Z','#fff091')
 art+=path('M150 17L155 27L166 29L158 37L159 48L150 43L140 48L142 37L134 29L145 27Z','#fffce2')
 art+=path('M121 82H179L185 97H115Z','#213164')+path('M134 85H166V93H134Z','#ffa719')
 for(let j=0;j<18;j++)art+=path('M'+(j%2?186+j*6:12+j*6)+' '+(7+(j*37)%90)+'l5 -3l4 8l-6 2Z',['#fff','#ffcf10','#ff4788'][j%3])
 }else if([3,4,6,7,9].includes(i)){
 art+='<ellipse cx="150" cy="78" rx="132" ry="40" fill="#fff7bc"/><ellipse cx="150" cy="78" rx="123" ry="33" fill="'+sky+'"/>'
 if(i===9)for(let j=0;j<5;j++)art+=path('M'+(51+j*40)+' 61h37v34h-37z',['#392860','#ff3542','#ffa60f'][j%3])
 else art+=path('M32 70L259 48L266 59L36 84Z','#fc3472')+circle(150,64,17,'#ffe42a')
 if(i===6)for(let j=0;j<4;j++)art+=circle(63+j*56,19+14*(j%2),14,'#ff5122')+circle(63+j*56,19+14*(j%2),8,'#ffa521')
 if(i===7)for(let j=0;j<3;j++)art+='<g transform="translate('+(65+j*80)+' '+(19+20*(j%2))+')">'+path('M0 -17L6 -6L18 -5L9 5L12 17L0 11L-12 17L-9 5L-18 -5L-6 -6Z','#ffe33f')+'</g>'
 }else{
 art+=path('M16 106L114 40H186L284 106Z',i===5?'#363196':'#ffd274')+path('M113 48V18H187V48','none','stroke="#163961" stroke-width="7"')+path('M106 17H195','none','stroke="#fff" stroke-dasharray="9" stroke-width="9"')
 art+=path('M123 98L150 84L177 98M132 78L150 69L168 78','none','stroke="white" stroke-width="6"')
 for(let s of [-1,1]){
 let x=150+s*76
 if(i===8)art+=path('M'+(x-33)+' 20h66v60h-66z','#6524bd')+circle(x-14,43,8,white)+circle(x+14,43,8,white)+circle(x-14,45,4,ink)+circle(x+14,45,4,ink)
 else if(i===5)art+=path('M'+(x-20)+' 55l26 -26l18 46l-25 22Z','#09f1fa')
 else if(i===0)art+=path('M'+x+' 86l-7 -66h13l6 66Z','#994026')+circle(x-16,27,22,'#087f5a')+circle(x+9,26,22,'#1fa948')+circle(x,12,19,'#7bc927')
 else art+=circle(x,63,25,i===10?'#34244c':i===1?'#fc2497':'#fc5426')+circle(x-7,54,8,'#fffbef99')
 }}
 return art
}
function modes(){
 let items=[-1,8,9,10,0,1,2,5,3,4,6,7]
 dialog('Choose a match','<div class="grid courses">'+items.map(i=>btn('<svg viewBox="0 0 300 106">'+courseArt(i)+'</svg><span>'+modesList[i+1]+'</span><small>'+(['Take the bridges','Sticky lanes','Crosswinds','Jump the wave','Roaming spinner','Launch pads','Dodge meteors','First to 15','Timed gates','Jump red tiles','Cannonballs'][i]||'32 → 16 → 8 → 1')+'</small>','pick('+i+')','tile '+(mode===i?'gold':sim.arenaMap(i)?'purple':'teal'))).join('')+'</div>','Close','hide()',true)
}

function roomView(){
resultOpen=false;let r=room;if(!r)return lobby()
let board=r.users.map((u,i)=>({...u,i})).sort((a,b)=>b.points-a.points).map(u=>'<span>'+(u.admin?'★ ':'')+u.name+(u.i===r.id?' (you)':'')+' <b>'+u.points+'</b></span>').join('')
let votes=maps.map((name,i)=>{let n=r.users.filter(u=>u.vote===i).length
return btn(name+(n?' • '+n:''),'vote('+i+')','vote '+(r.users[r.id].vote===i?'gold':i===r.map?'teal':''))}).join('')
dialog('Room • '+r.code,btn('Invite via QR','invite()','teal')+'<small>'+r.users.length+'/8 pilots • '+(r.fun?'Powers allowed':'Fair play')+' • +3 win / +1 play</small><div class=board>'+board+'</div><p>Next up • '+maps[r.map]+'</p><small>Vote below • Host’s vote breaks a tie among leaders</small><div>'+votes+'</div>'+(r.fun?(r.key?'<details><summary>Show admin key</summary><small>'+r.key+'</small></details>':'')+(r.users[r.id].admin?'':btn('Admin','adminMenu(true)','purple')):'')+'<p>'+(r.id?'Waiting for host…':r.users.length<2?'Share the server address and room code.':btn('Start match','send({type:&quot;start&quot;})','teal'))+'</p>','Leave','disconnect();lobby()',true)}
function vote(map){send({type:'vote',map})}
function result(){
if(!playing)return
let g=game,p=g.players[idx],cup=!online&&!duo&&mode<0,win=q=>sim.won(g,q)
let next=cup&&win(p)&&level<2,prize=(online?room.fun:p.admin)?0:(win(p)?next?35:60:15)+p.score*2
playing=false;resultOpen=true;$('race').hidden=true;track.visible=false;stage.visible=true;$('home').hidden=false
data.xp+=2*prize;data.cash+=prize;if(win(p)&&prize&&!next)data.wins++
if(prize){data.records??={};let value=g.hunt?p.score:g.arena?p.lives:p.rank||99
if(data.records[g.map]==null||(g.arena?value>data.records[g.map]:value<data.records[g.map]))data.records[g.map]=value}
refresh()
let order=(a,b)=>g.hunt?b.score-a.score:g.arena?b.lives-a.lives:(a.rank||99)-(b.rank||99)||b.z-a.z
let rows=g.players.filter(q=>q.name).sort(order).map(q=>'<div class=score><span>'+q.name+'</span><strong>'+(g.hunt?q.score+' ★':g.arena?q.lives+' ♥':q.rank?'#'+q.rank:'DNF')+'</strong><span>'+(win(q)?'✓':'Out')+'</span></div>').join('')
if(cup){
 let finishers=g.players.filter(win).sort(order)
 cupCrew=finishers.filter(x=>x.bot).map(q=>({avatar:q.avatar,color:q.color,wing:q.wing,ears:q.ears}))
 rows='<div class=steps>'+cupMaps.map((m,i)=>'<span class="'+(i===level?'now':i<level?'done':'')+'">'+(i<level?'✓ ':'')+maps[m]+'<small>'+[32,16,8][i]+' runners</small></span>').join('')+'</div>'+rows
}
let title=duo?'Results':win(p)?g.hunt?'Star champion!':g.arena?'Survived!':next||!cup?'Qualified!':'Champion!':'Knocked out'
beep(win(p)?830:120)
dialog(title,'<small>'+maps[g.map]+(g.hunt?' • High score '+Math.max(...g.players.map(q=>q.score))+' ★':'')+'</small><div>'+rows+'</div><p>'+(prize?'+'+prize+' coins • +'+prize*2+' XP':'Powers match • No rewards')+'</p>'+(online?'':btn('Lobby','lobby()')),online?'Room':next?'Next race':'Play again',online?'roomView()':next?'level++;startRound()':duo?'localStart()':'solo()')
startShow(g,win,order,title)
}
function celebrate(){for(let i=0;i<42;i++){
let e=document.createElement('div')
e.className='paper';e.style.cssText='position:fixed;pointer-events:none;left:'+random()*100+'%;top:-2em;background:'+[pink,gold,'#6affff','#b896ff'][i%4]+';width:.34em;height:.65em'
document.body.append(e)
e.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(110vh) rotate(680deg)'}],{duration:1200+random()*1100,delay:random()*520}).onfinish=()=>e.remove()}}
const drops=[],loops=[],stars3=[],starPath=new T.Shape()
for(let i=0;i<10;i++){
let a=i*PI/5,r=i%2?.48:1
starPath[i?'lineTo':'moveTo'](r*sin(a),r*cos(a))}
starPath.closePath()
const starGeo=new T.ExtrudeGeometry(starPath,{depth:.22,bevelThickness:.06,bevelSize:.04,bevelSegments:1})
function buildExtras(){
let {map,haz,stars,arena}=game
drops.length=loops.length=stars3.length=0
for(let [i,b] of stars.entries()){
let g=group(world);g.userData.pickup=true;stars3.push(g)
part(g,starGeo,'#ffb400',0,0,0,.74)
part(g,starGeo,'#fff079',0,.01,.12,.54)
part(g,ringGeo,'#fff5a0',0,0,0,.87)
}
if(map===5&&!duo)for(let z=19;z<210;z+=32){
part(world,ringGeo,'#57ffff',0,0,-z,13)
part(world,ringGeo,pink,0,0,-z-1,13.1)
for(let s of [-1,1])for(let j=0;j<3;j++){
let gate=box('#42f4fc',s*(9-j*1.4),.085,z-9,.38,.04,2.5)
gate.rotation.y=s*.32}
}
if(map===6||map===7){
for(let i=0;i<16;i++){
let a=i*PI/8
let x=sin(a)*14,z=cos(a)*14
part(world,cone,map===6?'#c73653':'#672aa1',x,-.75,-z,1.16,4.5,1.2)
part(world,sphere,map===6?'#ffac26':'#fc63ff',x,1.4,-z,.52)
}}
}
function extraFrames(g,p,a){
for(let [i,b] of g.stars.entries()){
let star=stars3[i]
star.visible=a>=b.ready||a<0
star.position.set(b.x,1.18+.18*sin(t*3.7+i),-b.z)
star.rotation.y=sin(t*2+i)*.61
star.rotation.x=g.arena||duo?-1:0
}
if(flat){flatHUD(g,p,a);return}
for(let [i,h] of g.haz.entries()){
if(h.kind!=='meteor')continue
let phase=sim.obstacle(h,g)[3],group=ob[i]
group.visible=phase>.95&&phase<3.6&&a>=0
let [ring,warn,rock,tail]=group.children
ring.scale.setScalar(2.65)
ring.rotation.x=PI/2
warn.scale.set(2.6*Math.min(1,(phase-.9)/2.1),.025,2.6*Math.min(1,(phase-.9)/2.1))
rock.position.y=1+Math.max(0,3-phase)*13
tail.position.y=rock.position.y+1.75
rock.rotation.z=t*6;tail.visible=phase<3
rock.scale.setScalar(phase>=3?1.15+3*(phase-3):1.15)
}
let progress=g.arena?Math.max(a,0)/35:p.z/g.length
$('fill').style.width=Math.min(100,Math.max(0,progress*100))+'%'
let status=g.hunt?(duo?g.players.slice(0,countLocal).map((r,i)=>'P'+(i+1)+' '+r.score+' ★').join('　'):'★ '+p.score+' / 15'):g.arena?g.players.filter(q=>q.lives>0).length+' left':duo?g.players.slice(0,countLocal).map((r,i)=>'P'+(i+1)+' '+r.score+' ★').join('　'):p.shield?'SHIELD '+p.shield.toFixed(1)+'s':'★ '+p.score%3+' / 3'
$('status').textContent=status
}

const world=group(track),bots=[],ob=[],pool=[],tmp=new T.Vector3
track.visible=false
for(let i=0;i<32;i++){
let r=runner(track,i%9);r.root.scale.setScalar(.441);r.root.rotation.y=PI
r.shadow=part(track,disc,'#296dc3',0,.028,0,.36,.024,.326)
r.aura=part(r.root,ringGeo,'#f8ff6b',0,1.24,0,1.5)
r.trail=part(r.root,cube,'#3cfaff',0,.2,-1.8,.31,.1,3.4)
r.jet=part(r.root,cone,gold,0,-.25,0,.37,1,.37);r.jet.rotation.z=PI
r.wep=part(r.root,disc,'#a233ef',-.75,.96,.4,.22,1,.22);r.wep.rotation.x=PI/2
r.root.userData.runnerId=i;bots.push(r)}
function box(c,x,y,z,w,h,l){return part(world,cube,c,x,y,-z,w,h,l)}
// Batch repeated track pieces and character parts into one draw per geometry.
const batches=new Map(),raceGeo=new Map([[sphere,new T.SphereGeometry(1,12,9)],[disc,new T.CylinderGeometry(1,1,1,24)]])
const bendAmount={value:0}
function curve(z){return bendAmount.value*sin(z*.058)}
function syncTrack(eye,focus){
for(let m of batches.values())m.count=0
function visit(o){
 if(!o.visible)return
 if(o.parent===world&&eye){
 let z=-o.position.z,dx=o.position.x+curve(z)-eye.x,dz=z-eye.z,d=dx*eye.sx+dz*eye.sz,across=Math.abs(dx*eye.sz-dz*eye.sx)
 if(d< -1.1&&across<2.2&&o.position.y>1.38&&o.isMesh)return
 if(d<-.48&&o.userData.high)return
 if(d<-.4&&across<2.7&&o.userData.stand)return
 if(d< -1.7&&o.userData.pickup)return
 if(!game.arena&&Math.abs(dz)>78&&(!o.isMesh||o.scale.z<9))return
 }
 if(eye&&o.userData.runnerId!=null&&o.userData.runnerId!==focus){
 let v=o.position,dx=v.x+curve(-v.z)-eye.x,dz=-v.z-eye.z
 if(Math.abs(dx*eye.sz-dz*eye.sx)<.55&&dx*eye.sx+dz*eye.sz<-.48)return
 }
 if(o.isMesh){
 let b=batches.get(o.geometry)
 if(!b){
 b=new T.InstancedMesh(raceGeo.get(o.geometry)||o.geometry,new T.MeshStandardMaterial({roughness:.48}),3900)
 b.material.onBeforeCompile=shader=>{
shader.uniforms.bend=bendAmount
let project=T.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', 'mvPosition.x += bend * sin(-mvPosition.z * 0.058); mvPosition = modelViewMatrix * mvPosition;')
shader.vertexShader='uniform float bend;\n'+shader.vertexShader.replace('#include <project_vertex>',project)
}
b.frustumCulled=false;b.count=0;batches.set(o.geometry,b);scene.add(b)
 }
 b.setMatrixAt(b.count,o.matrixWorld);b.setColorAt(b.count++,o.material.color)
 }else for(let c of o.children)visit(c)
}
track.updateMatrixWorld(true)
for(let child of track.children)visit(child)
for(let b of batches.values()){b.visible=true;b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true}
}
const palettes=[
 ['#fee397','#f5ce76','#279f70'],['#ffa6d6','#f789bd','#d33065'],['#ffbd6b','#ffad56','#ab4c42'],['#38dcdc','#22adc3','#0d8878'],['#7466df','#a34fb3','#54349b'],['#252164','#383185','#04b6d8'],['#fa8059','#a24260','#9f2d38'],['#368acb','#2471ac','#043f85'],['#96e8ff','#6dd1fe','#4060bb'],['#f46234','#fd9849','#982c58'],['#ffcb79','#edb65a','#86313c']]
function landscape(g){
 const {map,arena,zones}=g
 const crewCount=arena?10:14
 for(let j=0;j<crewCount;j++){
 let s=j%2?1:-1,theta=j*2*PI/crewCount
 let z=arena?cos(theta)*14.5:9+13*j,x=arena?sin(theta)*14.5:s*14.3
 if(!arena&&z>g.length)break
 let stand=group(world);stand.userData.stand=true;stand.position.set(x,0,-z)
 stand.rotation.y=arena?-theta:-s*1.19
 let color=palettes[map][2]
 part(stand,disc,color,0,-.94,0,2.9,2,2.9)
 grove(stand,1.31,.12,-.64,1.34,j%2)
 grove(stand,-1.14,.07,-.92,.89,true)
 let spectator=runner(stand,0);dress(spectator,{avatar:1+j%3,color:(j*3+1)%10,wing:0})
 spectator.root.position.set(0,.11,.46);spectator.root.scale.setScalar(.575)
 spectator.arms[j%2].rotation.z=s*2.25
 grove(stand,.91,.09,1.53,.47,true)
 if(!arena&&map===0){
 let g=group(stand);g.position.set(-.55,0,-1.86)
 part(g,disc,'#964927',0,2.2,0,.29,4.9,.25).rotation.z=.14
 for(let k=0;k<7;k++){
 let a=k*PI*2/7
 part(g,leafGeo,k%2?'#4dbe3f':'#0b9166',cos(a)-.33,4.49+.24*sin(2*a),sin(a),1.8,.29,.58).rotation.set(0,-a,.1,'YXZ')
 }
 }}
 if(arena){
 for(let j=0;j<36;j++){
 let a=j*PI/18,r=17+j%3*1.6
 let floor=part(world,disc,palettes[map][2],sin(a)*r,-1.56,-cos(a)*r,2.28,1.2,2.28)
 if(j%3===0)grove(world,floor.position.x,-1,floor.position.z,1.62,true)
 }
 part(world,disc,['#34c9da','#613ca6','#743551','#35a487','#ff6723'][[3,4,6,7,9].indexOf(map)],0,-3.4,0,46,2,46)
 for(let j=0;j<12;j++){let a=j*PI/6
 let m=box('#fffce0',sin(a)*10.64,.018,cos(a)*10.64,.17,.032,1.14)
 m.rotation.y=-a}
 return
 }
 if(map===0){
 box('#24bdcf',0,-1.46,g.length/2,70,.24,g.length+55)
 for(let j=0;j<94;j++){
 let s=j%2?1:-1
 part(world,leafGeo,j%3?'#96c932':'#4ba051',s*(11.94+.95*sin(j*3)),.18,-j*1.72,.48,.42,.73)
 }
 }
 for(let b of zones){
 let col=b.kind==='pond'?'#28bde4':b.kind==='taffy'?'#963d9c':'#f76530'
 box(col,b.x,.039,b.z,b.w,.04,b.len)
 if(b.kind==='pond'){
 for(let s of [-1,1]){
 let x=b.x+s*4.85
 for(let j=-4;j<=4;j++)box(j%2?'#ce793c':'#ffb668',x,.111,b.z+j*1.3,4.36,.114,1.23)
 for(let l of [-1,1])for(let j of [-5,5])part(world,disc,'#8d5127',x+l*2.08,.234,-b.z+j,.145,.47,.145)
 }
 for(let j=-2;j<=2;j++)part(world,disc,'#8cd042',b.x+sin(j*3)*1.15,.09,-b.z+2.1*j,.57,.08,.57)
 }else if(b.kind==='taffy'){
 for(let j=0;j<8;j++)part(world,disc,'#dd5fbc',b.x+sin(j*4)*b.w*.36,.083,-b.z+cos(j)*b.len*.34,.48,.04,.47)
 }else{
 for(let j=-2;j<=2;j++)for(let s of [-1,1])box(white,b.x+j*3,.085,b.z+s*.77,.28,.04,2.1).rotation.y=s*b.dir*.65
 }
 }
}

function build(){
world.clear();ob.length=0;pool.length=0;$('labels').replaceChildren()
let {map,arena,length,players,haz,pads}=game
bots.forEach((r,i)=>{
let p=players[i];r.shadow.visible=r.root.visible=!!p;r.label=null
if(!p)return
dress(r,p);r.wep.visible=p.admin
r.root.position.set(p.x,0,-p.z);r.root.rotation.y=PI
if(!p.bot){
let el=document.createElement('span');el.className='label';el.textContent=duo?'P'+(i+1):i===idx?'YOU':p.name
el.style.background=i===idx?'#ffcc16':i===1?'#eb3473':'#314adc';if(i===idx){el.style.color=ink;el.style.textShadow='none'}
$('labels').append(el);r.label=el
}
})
buildExtras();landscape(game)
let [c,accent,rail]=palettes[map];bendAmount.value=arena||duo?0:[5,3,-6,0,0,4,0,0,4,0,-3][map]
if(arena){
for(let i=0;i<6;i++)part(world,disc,i%2?accent:c,0,-.54+i*.009,0,11.8-i*2,1,11.8-i*2)
for(let i=0;i<44;i++){let a=i*PI/22;box(i%2?white:gold,sin(a)*11.6,.03,cos(a)*11.6,1.65,.25,.6).rotation.y=-a}
}else{
for(let z=-12;z<length+10;z+=6){
box(z%12?c:accent,0,-.5,z,24,1,6)
for(let s of [-1,1]){
box(map===5?z%12?pink:"#1bfbff":z%12?white:rail,s*12,.1,z,.5,.52,6)
box(white,s*6,.008,z,.09,.012,2)
if(z%24===0){
box(white,13*s,1.7,z,.14,4,.14)
box(s>0?pink:gold,13.9*s,3,z,1.8,1,.12)
if(map===8){
 for(let k=-2;k<3;k++)part(world,sphere,k%2?'#ffeefa':white,s*(17+k*2),-1+cos(k*3),-z,3,1.73,3.6)
 let big=part(world,starGeo,gold,14*s,4.8,-z,1.65)
 big.rotation.z=s*.23
}else if(map===10){
 for(let j=0;j<3;j++)part(world,disc,'#854138',s*(15+sin(j)),j*1.2,-z+j*1.85,1.22,2.4,1.22)
 box('#f43049',15*s,5,z,3,2,.16)
 box('#482236',15*s,2,z,.2,8,.2)
}else if(map===0){
box('#aa603b',s*15,1.4,z,.55,4,.55)
for(let q=0;q<5;q++){
let a=q*PI*.4
let leaf=part(world,sphere,q%2?'#16cb73':'#80ec25',s*15+cos(a)*1.35,3.3,-z+sin(a)*1.35,2,.42,.79)
leaf.rotation.y=-a
}
}else if(map===1){
box(white,s*15,1.5,z,.26,4,.26)
part(world,disc,pink,s*15,3.8,-z,2,.7,2).rotation.x=PI/2
part(world,disc,gold,s*15,3.8,.4-z,1.15,.1,1.15).rotation.x=PI/2
}else for(let j=0;j<3;j++)box(j%2?pink:blue,s*(15+j),1,z+j*4,2,4+j*3,3)

}
}}
if(!duo)for(let z=22;z<length-15;z+=42){
 for(let sign of [-1,1]){
 let wood=map===0?'#894426':rail
 part(world,disc,wood,sign*11.55,3,-z,.19,6,.19)
 part(world,sphere,gold,sign*11.55,6.12,-z,.33)
 }
 for(let j=-9;j<=9;j++){
 let high=5.05+.011*j*j
 box('#604533',j*1.23,high,z,1.3,.059,.08).rotation.z=.018*j
 let pennant=part(world,cone,[gold,white,pink,'#19c9aa'][(j+9)%4],j*1.23,high-.42,-z,.54,.96,.1)
 pennant.rotation.z=PI
 }}
for(let pad of pads){
box(pad.launch?'#18eaff':'#00c275',pad.x,.035,pad.z,pad.launch?6:3.6,.06,3)
for(let s of [-1,1])for(let j of [-.68,.54])box('#ebff85',pad.x+s*.6,.08,pad.z+j,1.6,.04,.34).rotation.y=-s*.53}
for(let i=0;i<24;i++)for(let j=0;j<2;j++)box((i+j)%2?white:ink,i-11.5,.02,length+j,1,.03,1)
for(let s of [-1,1])box(pink,11.6*s,3,length,.78,6,.78)
box(gold,0,6,length,24,1.2,1)
for(let i=0;i<24;i++)box(i%2?white:ink,i-11.5,6,length-.52,1,.72,.08)
}
for(let h of haz){
let g=group(world);g.userData.high=['ball','block','cannon','gate'].includes(h.kind);ob.push(g)
if(h.kind==='tile'){
 for(let col of ['#303262','#ffb70d','#ff2535'])part(g,cube,col,0,.035,0,3.87,.094,3.87)
 part(g,cube,white,0,.109,-.3,.36,.04,1.48)
 part(g,disc,white,0,.109,.91,.24,.044,.24)
}else if(h.kind==='gate'){
 part(g,cube,'#482893',0,1.84,0,7.87,3.62,1.22)
 for(let i=-3;i<=3;i++)part(g,cube,'#b182ee',i,.53,0,.44,.83,1.26).rotation.z=.36
 for(let i of [-1,1])part(g,sphere,white,i*1.42,2.23,.63,.65,.73,.22)
 for(let i of [-1,1])part(g,sphere,ink,i*1.34,2.1,.83,.28,.35,.09)
 part(g,cube,ink,0,1.56,.62,1.32,.26,.22)
 part(g,cube,'#29f6b2',0,.06,0,7.86,.063,1.55)
 part(g,cube,'#ffbe14',0,.06,0,7.86,.063,1.55)
 part(g,cube,'#f02c55',0,.06,0,7.86,.063,1.55)
}else if(h.kind==='cannon'){
 let barrel=part(world,disc,'#251b44',h.x,1.54,-h.z,1.82,3.1,1.82);barrel.rotation.z=PI/2
 part(world,disc,gold,h.x*.91,1.54,-h.z,1.94,.34,1.94).rotation.z=PI/2
 box('#ffc791',0,.03,h.z,23.9,.042,.25)
 part(g,sphere,'#302548',0,1.44,0,1.46)
 part(g,sphere,'#9f94b3',-.54,2.18,1,.33,.19,.25)
 for(let j=1;j<=3;j++)part(g,sphere,j===1?'#ff4b1d':gold,Math.sign(h.x)*j*1.04,1.5,0,1.26-.24*j)
}
else if(h.kind==='meteor'){
part(g,ringGeo,'#fff3a3',0,.12,0,2.65)
part(g,disc,'#fc3030',0,.064,0,2,.02,2)
part(g,sphere,'#fe7925',0,0,0,1.2)
part(g,cone,gold,0,0,0,1,3)
}else if(h.kind==='gap'){
part(g,cube,'#eb1172',0,.055,0,24,.09,4.5)
for(let j of [-2,2])part(g,cube,'#ffb9e4',0,.11,j,24,.06,.23)
for(let j=-11;j<12;j+=2)part(g,cube,'#ff5ac0',j,.12,0,.56,.04,3.6).rotation.y=.4
}else if(h.kind==='ball'){
part(g,sphere,pink,0,1.47,0,1.65)
part(g,sphere,white,0,1.47,0,1.69,.56,1.69)
}else{
let bar=h.kind==='bar'
part(g,cube,h.kind==='block'?blue:h.kind==='wave'?'#ff5b15':pink,0,h.h/2,0,h.w,h.h,.75)
for(let x=1-h.w/2;x<h.w/2;x+=2)part(g,cube,white,x,h.h/2,0,.45,h.h+.04,.79).rotation.z=.21
if(bar){part(g,disc,gold,0,.56,0,.66,1.1,.66);part(g,sphere,pink,0,1.06,0,.65,.5,.65)}
}}
for(let i=0;i<10;i++)pool.push([part(world,sphere,'#ff37eb',0,0,0,1),part(world,cube,'#fdff36',0,0,0,1)])
}
let cupMaps=[],cupCrew=[]
function solo(){
 online=false;duo=false;idx=0;level=0;cupCrew=[]
 let choices=[0,1,2,5,8,10],take=()=>choices.splice(Math.floor(random()*choices.length),1)[0]
 cupMaps=[take(),take(),take()]
 startRound()
}
function startRound(){
 let m=mode<0?cupMaps[level]:mode,n=mode<0?[32,16,8][level]:m===7?8:sim.arenaMap(m)?16:32
 let g=sim.create(m,[{avatar:data.avatar,color:data.color,ears:data.ears,wing:data.wing,name:'You',admin:soloAdmin}],n,mode<0&&n===8?1:n/2)
 if(mode<0){g.cup=true;g.round=level;cupCrew.forEach((d,i)=>{if(g.players[i+1])Object.assign(g.players[i+1],d)})}
 begin(g)
}

function begin(g){
stopShow();resetCam()
game=g;hide();resultOpen=false;playing=true;paused=false;keys={};stage.visible=false;track.visible=false
$('home').hidden=true;$('race').hidden=false;$('exit').innerText=online?'Exit':'II'
$('power').hidden=!g.players[idx].admin
$('stick').hidden=duo;releaseStick();$('actions').hidden=$('dirs').hidden=duo
$('tip').innerText=duo?'P1 WASD · Space　P2 Arrows · Enter'+(countLocal===3?'　P3 IJKL · U':''):matchMedia('(pointer:coarse)').matches?'Left stick to move • Swipe to look':'WASD / arrows　·　Space jump　·　Shift dive　·　Drag to look　·　C reset'
if(!duo&&g.map>=8)$('tip').innerText=['Run under raised gates or switch lanes','Jump when the warning tiles turn red','Dodge the cannonballs or use launch pads'][g.map-8]
bendAmount.value=g.arena||duo?0:[5,3,-6,0,0,4,0,0,4,0,-3][g.map]
if(!flat)build();beep(420)
if(!duo&&g.map>=5&&g.map<=7&&matchMedia('(pointer:coarse)').matches)$('tip').textContent=['Jump pink gaps • Cyan pads launch you','Dodge red circles • Jump the bar','Collect 15 stars • Jump the bar'][g.map-5]
}
function lobby(){
stopShow()
resultOpen=false;playing=false;paused=false;duo=false;track.visible=false;stage.visible=true;sky.position.z=0
$('race').hidden=true;$('home').hidden=false;hide()}
function pauseRun(){
if(!playing||paused)return
keys={};move()
if(online)return dialog('Leave the match?','<p>The game keeps running.</p>'+btn('Leave room','disconnect();lobby()','pink'),'Stay','hide()')
paused=true;dialog('Paused',btn('Leave match','lobby()','pink'),'Resume','paused=false;hide()')}


function move(){if(online&&playing)send({type:'move',...inputs()[0]})}
function act(k,i=0){
if(!playing||paused||!$('veil').hidden)return
if(online)send({type:'act',key:k});else sim.action(game,i,k)
if(game.elapsed>=0)beep(k==='jump'?520:k==='dive'?285:160)
}
const bindings={Space:'jump',ShiftLeft:'dive',ShiftRight:'dive',Enter:'jump',KeyF:'fly',KeyQ:'blast',KeyE:'pulse'}
onkeydown=e=>{
if(show&&['Space','Enter','Escape'].includes(e.code)&&!e.repeat){e.preventDefault();stopShow();return}
if(!playing||e.repeat)return
if(e.code==='KeyC'&&!paused&&$('veil').hidden){resetCam();return}
if(e.code==='Escape'){pauseRun();return}
if(!$('veil').hidden)return
e.preventDefault();keys[e.code]=1;move();if(duo&&countLocal===3&&['KeyU','KeyO'].includes(e.code))act(e.code==='KeyU'?'jump':'dive',2)
if(bindings[e.code])act(bindings[e.code],duo&&['ShiftRight','Enter'].includes(e.code)?1:0)}
onkeyup=e=>{keys[e.code]=0;move()}
for(let k of ['left','right','up','down','jump','dive','fly','blast','pulse']){
let b=$(k);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[k]=1;move();if(!['left','right','up','down'].includes(k))act(k)}
b.onlostpointercapture=()=>{keys[k]=0;move()}}
onblur=()=>{keys={};releaseStick();move();if(!online)pauseRun()}
function resize(){if(flat){if(!sheet.isConnected)useCanvas();else fitCanvas();return}cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,data.quality,Math.sqrt((data.quality===1?650000:2100000)/Math.max(1,innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
let dragID=null,lastX=0
$('home').onpointerdown=e=>{if(e.target!==$('home')||flat)return;dragID=e.pointerId;lastX=e.clientX;$('home').setPointerCapture(dragID)}
$('home').onpointermove=e=>{if(e.pointerId!==dragID)return;turn+=(e.clientX-lastX)*.015;lastX=e.clientX}
$('home').onlostpointercapture=()=>dragID=null
function showRace(dt){
let g=game,p=g.players[idx],arena=g.arena,a=g.elapsed
let hud=(g.cup?'R'+(level+1)+' / 3 · ':'')+maps[g.map]+'　'+(g.hunt?Math.ceil(35-Math.max(0,a))+'s • Best '+Math.max(...g.players.map(q=>q.score))+' ★':arena?Math.ceil(35-Math.max(0,a))+'s　'+(duo?g.players.slice(0,countLocal).map((r,i)=>'P'+(i+1)+' '+r.lives+' ♥').join('　'):'♥ '+p.lives+'/3'):g.finished+'/'+g.limit+' qualified'+(duo?'':' • '+Math.max(0,Math.ceil(g.length-p.z))+' m'))
$('place').hidden=arena||duo
if(!arena&&!duo){
 let rank=p.rank||1+g.players.filter(q=>q!==p&&(q.rank||q.z>p.z)).length
 $('place').innerText='#'+rank+' / '+g.players.length
 $('place').classList.toggle('out',rank>g.limit)
}
if($('hud').textContent!==hud)$('hud').innerText=hud
$('count').innerText=a<0?(g.hunt?'First to 15':arena?'Survive!':'Top '+g.limit+' qualify')+' • '+Math.ceil(-a):a<.65?'GO!':!duo&&(p.rank||!p.lives)?(p.rank?'#'+p.rank+' • Finished':'Out'):''
$('dive').style.opacity=p.cool>0?.55:1
if(p.admin){$('fly').innerText=p.fly?'F Land':'F Fly';$('blast').style.opacity=$('pulse').style.opacity=p.gun?.55:1}
if(flat){flatHUD(g,p,a);return}
for(let [i,h] of g.haz.entries()){
let [x,z,angle,phase]=sim.obstacle(h,g),o=ob[i];o.position.set(x,0,-z);
if(h.kind==='tile'){
 let k=phase<2.1||phase>4.3?0:phase<3.45?1:2
 o.children.forEach((obj,j)=>obj.visible=j===k||(j>=3&&k>0))
}
if(h.kind==='gate'){
 let k=phase<1.5?0:phase<2.14?1:2
 o.position.y=5*Math.min(1,Math.max(0,(2.24-phase)*3.8),phase*4)
 o.children.slice(-3).forEach((obj,j)=>{obj.visible=j===k;obj.position.y=.062-o.position.y})
}
o.rotation.y=angle;o.visible=true
}
extraFrames(g,p,a)
pool.forEach(([orb,beam],i)=>{
let f=g.fx[i];orb.visible=!!f?.pulse;beam.visible=!!f&&!f.pulse
if(!f)return
if(f.pulse){orb.position.set(f.x,.5,-f.z);let r=8*(1-f.time/.44);orb.scale.set(r,.24,r)}
else{beam.position.set((f.x+f.X)/2,1+(f.y+f.Y)/2,-(f.z+f.Z)/2);beam.lookAt(f.X,1+f.Y,-f.Z);beam.scale.set(.17,.17,Math.hypot(f.X-f.x,f.Z-f.z,f.Y-f.y))}
})
g.players.forEach((q,i)=>{
let r=bots[i];r.root.visible=r.shadow.visible=q.lives>0&&(arena||duo||abs(q.z-p.z)<65)
let v=r.root.position;v.lerp(tmp.set(q.x,q.y,-q.z),online?1-Math.exp(-dt*24):1)
r.shadow.position.set(v.x,.036,v.z)
r.jet.visible=q.fly;r.aura.visible=q.shield>0;r.aura.rotation.y=3*t;r.trail.visible=q.boost>0||q.dash>0;r.body.rotation.x=q.stun?6.28*(q.stun/.48):q.dash?1.19:q.slide&&!q.y?.62:0
let run=q.running&&a>0&&!q.rank?1:0,step=sin(t*17+i)*run
r.root.rotation.y+=Math.atan2(sin(q.facing-r.root.rotation.y),cos(q.facing-r.root.rotation.y))*Math.min(1,dt*16)
r.body.rotation.z=q.stun?sin(q.stun*12)*1.12:.154*step;r.head.rotation.z=q.stun?.61*sin(q.stun*32):-.08-.15*step
r.body.position.y=q.stun?1.68*Math.sin(q.stun*PI/.48):.11*abs(step)
r.legs.forEach((m,j)=>m.rotation.x=(j?1:-1)*(q.stun?1.33*cos(q.stun*26):step*1.04))
r.arms.forEach((m,j)=>{m.rotation.x=(q.stun?1.85*sin(q.stun*31):q.dash?1.5:1.1*step)*(j?1:-1);m.rotation.z=(j?1:-1)*(q.y>0?1.83:.48+.21*step)})
})
sky.position.z=arena?0:-p.z
}
let show=null
const podium=document.createElement('canvas'),orth=new T.OrthographicCamera(-1,1,1,-1,1,3000)
podium.id='launchpad';podium.hidden=true
$('cosmos').after(podium)
const riseIn=u=>{u=clampView(u,0,1);return u*u*(3-2*u)}
function startShow(g,win,order,title){
 const array=g.players.slice().sort(order),through=array.filter(win)
 let good=win(g.players[idx])
 show={start:performance.now(),g,through,good,title,burst:false,items:g.players.map((q,i)=>({q,i,win:win(q),place:through.indexOf(q),badge:null}))}
 $('panel').parentElement.hidden=true;$('home').hidden=true;stage.visible=sky.visible=false
 $('roundName').textContent=maps[g.map]+(g.cup?'  /  '+(level===2?'Final':'Round '+(level+1)):'')
 $('headline').textContent='Round over';$('headline').style.color='#fff8eb'
 $('through').textContent=g.players.length+' runners'
 $('badgeLine').replaceChildren()
 for(let obj of show.items)if(!obj.q.bot){
  let tag=document.createElement('span')
  tag.textContent=duo?'P'+(obj.i+1):obj.i===idx?'YOU':obj.q.name
  if(obj.i!==idx)tag.style.background='#9ef6ff'
  $('badgeLine').appendChild(tag);obj.badge=tag
 }
 sheet.hidden=true
 if(!flat){
  world.visible=false;bendAmount.value=0
  for(let r of bots)r.shadow.visible=r.root.visible=false
 }
 $('finale').hidden=podium.hidden=false
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){stopShow();return}
 drawShow(show.start)
}
function stopShow(){
 if(!show)return
 sheet.hidden=false;show=null;$('finale').hidden=podium.hidden=true;$('badgeLine').replaceChildren()
 for(let r of bots){r.root.scale.setScalar(.441);r.root.rotation.set(0,PI,0)}
 world.visible=true;stage.visible=sky.visible=true
 for(let b of batches.values())b.visible=false
 $('home').hidden=false;$('veil').hidden=false
 $('panel').scrollTop=0;previous=performance.now()
}
function drawShow(now){
 let S=show,u=(now-S.start)/1000
 if(u>4.4){stopShow();return}
 const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,1.5),n=S.items.length,m=S.through.length,final=m===1,unit=Math.min(w,h)
 if(podium.width!==Math.round(w*d)||podium.height!==Math.round(h*d)){podium.width=Math.round(w*d);podium.height=Math.round(h*d)}
 let prev=pen;pen=podium.getContext('2d');pen.setTransform(d,0,0,d,0,0)
 let grad=pen.createLinearGradient(0,0,0,h)
 for(let [r,c] of [[0,'#242074'],[.35,'#4258d6'],[.79,'#33c8f2'],[1,'#b7fcff']])grad.addColorStop(r,c)
 pen.fillStyle=grad;pen.fillRect(0,0,w,h)
 for(let j=0;j<16;j++){
  let a=j*PI/8+u*.052
  poly('#ffffff0c',w*.5,h*.58,w*.5+2*w*cos(a),h*.58+2*h*sin(a),w*.5+2*w*cos(a+.16),h*.58+2*h*sin(a+.16))
 }
 for(let j=0;j<58;j++){
  let xx=(j*.618%1)*w,yy=((j*.313+u*.027)%1)*h,r=(1+sin(6*u+j)*.36)*unit*.0025
  if(j%4)oval(xx,yy,r,r,'#ddffffa0')
  else{line('#fffbcd',r,xx-r*3,yy,xx+r*3,yy);line('#fffbcd',r,xx,yy-3*r,xx,yy+3*r)}
 }
 for(let j=-1;j<=18;j++){
  let xx=w*(j/17+.015*sin(u+j)),yy=h*(1+.048*sin(1.6*j+u*.5))
  oval(xx,yy,w*.1,h*(.13+.036*sin(j*5)),'#b3edff')
  oval(xx,yy+.064*h,w*.1,h*(.14+.036*sin(j*5)),white)
 }
 let progress=riseIn((u-1.98)/.72)
 let top=u<1?'Round over':u<2.05?'Who made it?':!m?'Knocked out':duo?(final?(S.through[0].name||cast[S.through[0].avatar])+' wins!':'Results'):S.title
 if($('headline').textContent!==top)$('headline').textContent=top
 $('headline').style.color=u<2.05?'#fff8eb':S.good||duo?'#ffdc3c':'#ff90ac'
 let punch=clampView((u-2.05)*4,0,1)
 $('callout').style.transform='scale('+(1-.64*(1-riseIn(u/.28))+.18*sin(punch*PI))+')'
 let remaining=n-Math.round((n-m)*riseIn((u-1.08)/.93))
 $('through').textContent=u<1.96?remaining+' runners':final?'★ '+(S.through[0].name||cast[S.through[0].avatar])+' ★':m+' / '+n+(S.g.hunt?' winners':S.g.arena?' survived':' qualified')
 if(!S.burst&&u>2.1){S.burst=true;if(m)celebrate()}
 const layout=(i,num)=>{
  let cols=Math.max(1,Math.min(num,Math.ceil(Math.sqrt(num*w/h*1.32)))),rows=Math.ceil(num/cols)
  let spacing=Math.min(.91*w/cols,.66*h/rows*.93,unit*.54),row=Math.floor(i/cols),last=Math.min(cols,num-row*cols)
  return [w*.5+(i%cols-(last-1)*.5)*spacing,h*.527+(row-(rows-1)*.5)*spacing*1.07,spacing]
 }
 if(!flat){
  orth.left=-w/2;orth.right=w/2;orth.top=h/2;orth.bottom=-h/2;orth.position.set(0,0,1400);orth.updateProjectionMatrix()
  scene.fog.near=2400;scene.fog.far=2900
 }
 for(let obj of S.items){
  let {q,i,win,place,badge}=obj,base=layout(i,n),dest=win?layout(place,m):base
  let pop=riseIn((u-.013*(i%8))/.4),drop=win?0:clampView((u-1.02-.035*(i%8))/.68,0,1)
  let X=base[0]+(dest[0]-base[0])*progress+drop*drop*base[2]*cos(i*5)*.5
  let size=base[2]+(dest[2]-base[2])*progress
  let Y=base[1]+(dest[1]-base[1])*progress+size*.31+h*.64*(1-pop)+drop*drop*h*1.25+sin(3.3*u+i*.8)*size*.029
  let hop=win&&u>2.55?abs(sin((u-2.55)*4.83))*size*.14:0
  let shade=u<.96?'#42dfff':win?'#46f8a2':'#ff5274'
  let r=bots[i],gone=drop>=1
  if(!flat)r.root.visible=!gone
  if(badge)badge.hidden=gone
  if(gone)continue
  let R=size*.385
  if(win&&u>.97){
   let plume=.21+.05*sin(24*u+i)
   poly('#89fff5',X-R*.54,Y+size*.08,X,Y+size*plume,X+R*.54,Y+size*.08)
   poly('#ffffff',X-R*.3,Y+size*.08,X,Y+size*plume*.82,X+R*.3,Y+size*.08)
  }
  oval(X,Y+.07*size,R,R*.205,'#19194f')
  oval(X,Y+.036*size,R,R*.223,shade)
  oval(X,Y,R,R*.227,'#f6fdff')
  oval(X,Y,R*.86,R*.17,shade)
  oval(X,Y,R*.51,R*.103,'#19247566')
  if(badge){badge.style.left=X+'px';badge.style.top=Y-size*.725-hop+'px';badge.style.fontSize=clampView(.153*size,9,20)+'px'}
  if(flat){
   pen.save();pen.translate(X,Y-size*.32-hop);pen.rotate(drop*5.4)
   mascot({...q,stun:0,dash:0,shield:0},0,0,size*.73,sin(u*7+i),false);pen.restore()
  }else{
   let k=size*.222
   r.root.position.set(X-w*.5,h*.5-Y+hop,0);r.root.scale.setScalar(k)
   r.root.rotation.set(0,.29*sin(3*u+i),drop*4.7)
   r.jet.visible=r.aura.visible=r.trail.visible=r.wep.visible=false
   r.body.rotation.set(0,0,.08*sin(u*5+i));r.body.position.y=0;r.head.rotation.z=.12*cos(6*u+i)
   r.arms.forEach((arm,j)=>{arm.rotation.x=drop*3;arm.rotation.z=(j?1:-1)*(win&&u>.98?2.26+.36*sin(14*u+i):drop?1.67:.54)})
   r.legs.forEach((leg,j)=>leg.rotation.x=(j?1:-1)*(hop>0?.54*sin(9*u):drop*1.5))
  }
 }
 pen=prev
 if(!flat){
  syncTrack(null,-1)
  try{renderer.render(scene,orth)}catch{switchFlat()}
 }
}

let lobbyStamp=0,previous=performance.now()
function frame(now){$('startup')?.remove();
if(show){drawShow(now);requestAnimationFrame(frame);return}
if(!playing&&!$('veil').hidden&&now-lobbyStamp<90){requestAnimationFrame(frame);return}
lobbyStamp=now
let dt=Math.min(.12,(now-previous)/1000);previous=now;t+=dt
if(playing){
if(!paused&&!online){
let inp=inputs(),n=Math.ceil(dt*60)
for(let i=0;i<n;i++)sim.step(game,inp,dt/n)
if(!game.arena&&game.players.every(q=>q.bot||q.rank))for(let i=0;i<20&&!game.over;i++)sim.step(game,[],1/60)
if(game.over){result();requestAnimationFrame(frame);return}
}
if(playing){
 showRace(dt)
 sky.visible=false;scene.fog.near=32;scene.fog.far=88
 try{drawViews(dt)}catch(e){if(flat)throw e;switchFlat()}
 requestAnimationFrame(frame);return
}
}else{
if(dragID===null)turn=Math.atan2(sin(turn),cos(turn))*Math.exp(-dt*4);if(flat){flatLobby();requestAnimationFrame(frame);return}cam.aspect=innerWidth/innerHeight;cam.fov=49;cam.updateProjectionMatrix();let portrait=cam.aspect<=1;cam.position.set(0,2.88,portrait?Math.max(9,4.2/cam.aspect):7.42);cam.lookAt(0,portrait?.68:1.36,0)
airships.forEach((g,i)=>{g.position.y=g.userData.y+.31*sin(t*.65+i*1.4);g.rotation.z=.065*sin(t*.84+i)})
hero.head.rotation.z=-.09+.105*sin(t*1.82);hero.body.rotation.y=.32*sin(t*.86)-.12+turn;hero.body.position.y=.059+.042*sin(t*3)
hero.arms.forEach((m,i)=>m.rotation.x=.24*cos(t*3+i*3));sky.position.z=0}
if(flat){requestAnimationFrame(frame);return}if(!playing)for(let b of batches.values())b.visible=false;sky.visible=!playing;scene.fog.near=playing&&(game.arena||duo)?450:32;scene.fog.far=scene.fog.near+60;sky.position.x=.55*sin(t*.4);try{renderer.render(scene,cam)}catch(e){switchFlat()}requestAnimationFrame(frame)}
requestAnimationFrame(frame)
function invite() {
  if(!room)return;
  const url=new URL(location.href);url.hash='join='+room.code;
  const qr=qrcode(0,'M');qr.addData(url.href);qr.make();
  dialog('Join '+room.code,'<div id=inviteQr>'+qr.createImgTag(6,24,'Room invite')+'</div><small>Share this link with friends · '+room.users.length+' joined</small><input id=link readonly aria-label="Room link" style="user-select:text" onclick="this.select()">'+btn('Copy link','copyInvite(this)','teal'),'Room','roomView()');
  $('link').value=url.href;
}
async function copyInvite(el){
let input=$('link');input.select()
try{if(navigator.clipboard)await navigator.clipboard.writeText(input.value);else if(!document.execCommand('copy'))throw Error();el.textContent='Copied!'}catch{el.textContent='Select & copy above'}
}
function openInvite(){
let match=location.hash.match(/^#join=([A-Z2-9]{5})$/)
if(!match||playing||socket)return
dialog('Join '+match[1],'<small>Enter a nickname for this room</small><input id=nick maxlength=12 placeholder="Nickname"><input hidden id=code value="'+match[1]+'">'+btn('Join room','nickname();connect(false)','teal'),'Cancel','hide()')
$('nick').value=data.name||''
$('nick').onkeydown=e=>{if(e.key==='Enter'){nickname();connect(false)}}
}


openInvite();onhashchange=()=>openInvite()

addEventListener("blur",()=>{keys={};releaseStick();});
document.addEventListener("visibilitychange",()=>{if(document.hidden){keys={};releaseStick();}});

window.ToniParty?.register({join(c){data.name=c.name;if(c.role==='host')createMenu();else joinMenu();if($('nick'))$('nick').value=c.name;if($('code'))$('code').value=c.code||'';return connect(c.role==='host')},start(){send({type:'start'})}});
