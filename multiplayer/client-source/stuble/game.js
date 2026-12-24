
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

var qrcode = (function() {
  var qrcode2 = function(typeNumber, errorCorrectionLevel) {
    var PAD0 = 236;
    var PAD1 = 17;
    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];
    var _this = {};
    var makeImpl = function(test, maskPattern) {
      _moduleCount = _typeNumber * 4 + 17;
      _modules = (function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      })(_moduleCount);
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
          if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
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
        _modules[r][6] = r % 2 == 0;
      }
      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = c % 2 == 0;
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
              if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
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
        var mod = !test && (bits >> i & 1) == 1;
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }
      for (var i = 0; i < 18; i += 1) {
        var mod = !test && (bits >> i & 1) == 1;
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };
    var setupTypeInfo = function(test, maskPattern) {
      var data2 = _errorCorrectionLevel << 3 | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data2);
      for (var i = 0; i < 15; i += 1) {
        var mod = !test && (bits >> i & 1) == 1;
        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }
      for (var i = 0; i < 15; i += 1) {
        var mod = !test && (bits >> i & 1) == 1;
        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }
      _modules[_moduleCount - 8][8] = !test;
    };
    var mapData = function(data2, maskPattern) {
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
              if (byteIndex < data2.length) {
                dark = (data2[byteIndex] >>> bitIndex & 1) == 1;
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
          dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;
        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
        }
      }
      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }
      var data2 = new Array(totalCodeCount);
      var index = 0;
      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data2[index] = dcdata[r][i];
            index += 1;
          }
        }
      }
      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data2[index] = ecdata[r][i];
            index += 1;
          }
        }
      }
      return data2;
    };
    var createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
      var buffer = qrBitBuffer();
      for (var i = 0; i < dataList.length; i += 1) {
        var data2 = dataList[i];
        buffer.put(data2.getMode(), 4);
        buffer.put(data2.getLength(), QRUtil.getLengthInBits(data2.getMode(), typeNumber2));
        data2.write(buffer);
      }
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }
      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
      }
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }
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
    _this.addData = function(data2, mode2) {
      mode2 = mode2 || "Byte";
      var newData = null;
      switch (mode2) {
        case "Numeric":
          newData = qrNumber(data2);
          break;
        case "Alphanumeric":
          newData = qrAlphaNum(data2);
          break;
        case "Byte":
          newData = qr8BitByte(data2);
          break;
        case "Kanji":
          newData = qrKanji(data2);
          break;
        default:
          throw "mode:" + mode2;
      }
      _dataList.push(newData);
      _dataCache = null;
    };
    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + "," + col;
      }
      return _modules[row][col];
    };
    _this.getModuleCount = function() {
      return _moduleCount;
    };
    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber2 = 1;
        for (; typeNumber2 < 40; typeNumber2++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
          var buffer = qrBitBuffer();
          for (var i = 0; i < _dataList.length; i++) {
            var data2 = _dataList[i];
            buffer.put(data2.getMode(), 4);
            buffer.put(data2.getLength(), QRUtil.getLengthInBits(data2.getMode(), typeNumber2));
            data2.write(buffer);
          }
          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }
          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }
        _typeNumber = typeNumber2;
      }
      makeImpl(false, getBestMaskPattern());
    };
    _this.createTableTag = function(cellSize, margin) {
      cellSize = cellSize || 2;
      margin = typeof margin == "undefined" ? cellSize * 4 : margin;
      var qrHtml = "";
      qrHtml += '<table style="';
      qrHtml += " border-width: 0px; border-style: none;";
      qrHtml += " border-collapse: collapse;";
      qrHtml += " padding: 0px; margin: " + margin + "px;";
      qrHtml += '">';
      qrHtml += "<tbody>";
      for (var r = 0; r < _this.getModuleCount(); r += 1) {
        qrHtml += "<tr>";
        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += " border-width: 0px; border-style: none;";
          qrHtml += " border-collapse: collapse;";
          qrHtml += " padding: 0px; margin: 0px;";
          qrHtml += " width: " + cellSize + "px;";
          qrHtml += " height: " + cellSize + "px;";
          qrHtml += " background-color: ";
          qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
          qrHtml += ";";
          qrHtml += '"/>';
        }
        qrHtml += "</tr>";
      }
      qrHtml += "</tbody>";
      qrHtml += "</table>";
      return qrHtml;
    };
    _this.createSvgTag = function(cellSize, margin, alt, title) {
      var opts = {};
      if (typeof arguments[0] == "object") {
        opts = arguments[0];
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }
      cellSize = cellSize || 2;
      margin = typeof margin == "undefined" ? cellSize * 4 : margin;
      alt = typeof alt === "string" ? { text: alt } : alt || {};
      alt.text = alt.text || null;
      alt.id = alt.text ? alt.id || "qrcode-description" : null;
      title = typeof title === "string" ? { text: title } : title || {};
      title.text = title.text || null;
      title.id = title.text ? title.id || "qrcode-title" : null;
      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg = "", rect;
      rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
      qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
      qrSvg += ">";
      qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
      qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';
      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c)) {
            mc = c * cellSize + margin;
            qrSvg += "M" + mc + "," + mr + rect;
          }
        }
      }
      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += "</svg>";
      return qrSvg;
    };
    _this.createDataURL = function(cellSize, margin) {
      cellSize = cellSize || 2;
      margin = typeof margin == "undefined" ? cellSize * 4 : margin;
      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;
      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor((x - min) / cellSize);
          var r = Math.floor((y - min) / cellSize);
          return _this.isDark(r, c) ? 0 : 1;
        } else {
          return 1;
        }
      });
    };
    _this.createImgTag = function(cellSize, margin, alt) {
      cellSize = cellSize || 2;
      margin = typeof margin == "undefined" ? cellSize * 4 : margin;
      var size = _this.getModuleCount() * cellSize + margin * 2;
      var img = "";
      img += "<img";
      img += ' src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += ' width="';
      img += size;
      img += '"';
      img += ' height="';
      img += size;
      img += '"';
      if (alt) {
        img += ' alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += "/>";
      return img;
    };
    var escapeXml = function(s) {
      var escaped = "";
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch (c) {
          case "<":
            escaped += "&lt;";
            break;
          case ">":
            escaped += "&gt;";
            break;
          case "&":
            escaped += "&amp;";
            break;
          case '"':
            escaped += "&quot;";
            break;
          default:
            escaped += c;
            break;
        }
      }
      return escaped;
    };
    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = typeof margin == "undefined" ? cellSize * 2 : margin;
      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;
      var y, x, r1, r2, p;
      var blocks = {
        "\u2588\u2588": "\u2588",
        "\u2588 ": "\u2580",
        " \u2588": "\u2584",
        "  ": " "
      };
      var blocksLastLineNoMargin = {
        "\u2588\u2588": "\u2580",
        "\u2588 ": "\u2580",
        " \u2588": " ",
        "  ": " "
      };
      var ascii = "";
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = "\u2588";
          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = " ";
          }
          if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += " ";
          } else {
            p += "\u2588";
          }
          ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
        }
        ascii += "\n";
      }
      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
      }
      return ascii.substring(0, ascii.length - 1);
    };
    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;
      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }
      cellSize -= 1;
      margin = typeof margin == "undefined" ? cellSize * 2 : margin;
      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;
      var y, x, r, p;
      var white2 = Array(cellSize + 1).join("\u2588\u2588");
      var black2 = Array(cellSize + 1).join("  ");
      var ascii = "";
      var line2 = "";
      for (y = 0; y < size; y += 1) {
        r = Math.floor((y - min) / cellSize);
        line2 = "";
        for (x = 0; x < size; x += 1) {
          p = 1;
          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }
          line2 += p ? white2 : black2;
        }
        for (r = 0; r < cellSize; r += 1) {
          ascii += line2 + "\n";
        }
      }
      return ascii.substring(0, ascii.length - 1);
    };
    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? "black" : "white";
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    };
    return _this;
  };
  qrcode2.stringToBytesFuncs = {
    "default": function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 255);
      }
      return bytes;
    }
  };
  qrcode2.stringToBytes = qrcode2.stringToBytesFuncs["default"];
  qrcode2.createStringToBytes = function(unicodeData, numChars) {
    var unicodeMap = (function() {
      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw "eof";
        return b;
      };
      var count = 0;
      var unicodeMap2 = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode(b0 << 8 | b1);
        var v = b2 << 8 | b3;
        unicodeMap2[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + " != " + numChars;
      }
      return unicodeMap2;
    })();
    var unknownChar = "?".charCodeAt(0);
    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == "number") {
            if ((b & 255) == b) {
              bytes.push(b);
            } else {
              bytes.push(b >>> 8);
              bytes.push(b & 255);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };
  var QRMode = {
    MODE_NUMBER: 1 << 0,
    MODE_ALPHA_NUM: 1 << 1,
    MODE_8BIT_BYTE: 1 << 2,
    MODE_KANJI: 1 << 3
  };
  var QRErrorCorrectionLevel = {
    L: 1,
    M: 0,
    Q: 3,
    H: 2
  };
  var QRMaskPattern = {
    PATTERN000: 0,
    PATTERN001: 1,
    PATTERN010: 2,
    PATTERN011: 3,
    PATTERN100: 4,
    PATTERN101: 5,
    PATTERN110: 6,
    PATTERN111: 7
  };
  var QRUtil = (function() {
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
    var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
    var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
    var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
    var _this = {};
    var getBCHDigit = function(data2) {
      var digit = 0;
      while (data2 != 0) {
        digit += 1;
        data2 >>>= 1;
      }
      return digit;
    };
    _this.getBCHTypeInfo = function(data2) {
      var d = data2 << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
      }
      return (data2 << 10 | d) ^ G15_MASK;
    };
    _this.getBCHTypeNumber = function(data2) {
      var d = data2 << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
      }
      return data2 << 12 | d;
    };
    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };
    _this.getMaskFunction = function(maskPattern) {
      switch (maskPattern) {
        case QRMaskPattern.PATTERN000:
          return function(i, j) {
            return (i + j) % 2 == 0;
          };
        case QRMaskPattern.PATTERN001:
          return function(i, j) {
            return i % 2 == 0;
          };
        case QRMaskPattern.PATTERN010:
          return function(i, j) {
            return j % 3 == 0;
          };
        case QRMaskPattern.PATTERN011:
          return function(i, j) {
            return (i + j) % 3 == 0;
          };
        case QRMaskPattern.PATTERN100:
          return function(i, j) {
            return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
          };
        case QRMaskPattern.PATTERN101:
          return function(i, j) {
            return i * j % 2 + i * j % 3 == 0;
          };
        case QRMaskPattern.PATTERN110:
          return function(i, j) {
            return (i * j % 2 + i * j % 3) % 2 == 0;
          };
        case QRMaskPattern.PATTERN111:
          return function(i, j) {
            return (i * j % 3 + (i + j) % 2) % 2 == 0;
          };
        default:
          throw "bad maskPattern:" + maskPattern;
      }
    };
    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
      }
      return a;
    };
    _this.getLengthInBits = function(mode2, type) {
      if (1 <= type && type < 10) {
        switch (mode2) {
          case QRMode.MODE_NUMBER:
            return 10;
          case QRMode.MODE_ALPHA_NUM:
            return 9;
          case QRMode.MODE_8BIT_BYTE:
            return 8;
          case QRMode.MODE_KANJI:
            return 8;
          default:
            throw "mode:" + mode2;
        }
      } else if (type < 27) {
        switch (mode2) {
          case QRMode.MODE_NUMBER:
            return 12;
          case QRMode.MODE_ALPHA_NUM:
            return 11;
          case QRMode.MODE_8BIT_BYTE:
            return 16;
          case QRMode.MODE_KANJI:
            return 10;
          default:
            throw "mode:" + mode2;
        }
      } else if (type < 41) {
        switch (mode2) {
          case QRMode.MODE_NUMBER:
            return 14;
          case QRMode.MODE_ALPHA_NUM:
            return 13;
          case QRMode.MODE_8BIT_BYTE:
            return 16;
          case QRMode.MODE_KANJI:
            return 12;
          default:
            throw "mode:" + mode2;
        }
      } else {
        throw "type:" + type;
      }
    };
    _this.getLostPoint = function(qrcode3) {
      var moduleCount = qrcode3.getModuleCount();
      var lostPoint = 0;
      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {
          var sameCount = 0;
          var dark = qrcode3.isDark(row, col);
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
              if (dark == qrcode3.isDark(row + r, col + c)) {
                sameCount += 1;
              }
            }
          }
          if (sameCount > 5) {
            lostPoint += 3 + sameCount - 5;
          }
        }
      }
      ;
      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode3.isDark(row, col)) count += 1;
          if (qrcode3.isDark(row + 1, col)) count += 1;
          if (qrcode3.isDark(row, col + 1)) count += 1;
          if (qrcode3.isDark(row + 1, col + 1)) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }
      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode3.isDark(row, col) && !qrcode3.isDark(row, col + 1) && qrcode3.isDark(row, col + 2) && qrcode3.isDark(row, col + 3) && qrcode3.isDark(row, col + 4) && !qrcode3.isDark(row, col + 5) && qrcode3.isDark(row, col + 6)) {
            lostPoint += 40;
          }
        }
      }
      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode3.isDark(row, col) && !qrcode3.isDark(row + 1, col) && qrcode3.isDark(row + 2, col) && qrcode3.isDark(row + 3, col) && qrcode3.isDark(row + 4, col) && !qrcode3.isDark(row + 5, col) && qrcode3.isDark(row + 6, col)) {
            lostPoint += 40;
          }
        }
      }
      var darkCount = 0;
      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode3.isDark(row, col)) {
            darkCount += 1;
          }
        }
      }
      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;
      return lostPoint;
    };
    return _this;
  })();
  var QRMath = (function() {
    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i]] = i;
    }
    var _this = {};
    _this.glog = function(n) {
      if (n < 1) {
        throw "glog(" + n + ")";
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
  })();
  function qrPolynomial(num, shift) {
    if (typeof num.length == "undefined") {
      throw num.length + "/" + shift;
    }
    var _num = (function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num2 = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num2[i] = num[i + offset];
      }
      return _num2;
    })();
    var _this = {};
    _this.getAt = function(index) {
      return _num[index];
    };
    _this.getLength = function() {
      return _num.length;
    };
    _this.multiply = function(e) {
      var num2 = new Array(_this.getLength() + e.getLength() - 1);
      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
        }
      }
      return qrPolynomial(num2, 0);
    };
    _this.mod = function(e) {
      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }
      var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
      var num2 = new Array(_this.getLength());
      for (var i = 0; i < _this.getLength(); i += 1) {
        num2[i] = _this.getAt(i);
      }
      for (var i = 0; i < e.getLength(); i += 1) {
        num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
      }
      return qrPolynomial(num2, 0).mod(e);
    };
    return _this;
  }
  ;
  var QRRSBlock = (function() {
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
      var _this2 = {};
      _this2.totalCount = totalCount;
      _this2.dataCount = dataCount;
      return _this2;
    };
    var _this = {};
    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
      switch (errorCorrectionLevel) {
        case QRErrorCorrectionLevel.L:
          return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
        case QRErrorCorrectionLevel.M:
          return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
        case QRErrorCorrectionLevel.Q:
          return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
        case QRErrorCorrectionLevel.H:
          return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
        default:
          return void 0;
      }
    };
    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
      if (typeof rsBlock == "undefined") {
        throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
      }
      var length = rsBlock.length / 3;
      var list = [];
      for (var i = 0; i < length; i += 1) {
        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];
        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount));
        }
      }
      return list;
    };
    return _this;
  })();
  var qrBitBuffer = function() {
    var _buffer = [];
    var _length = 0;
    var _this = {};
    _this.getBuffer = function() {
      return _buffer;
    };
    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
    };
    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit((num >>> length - i - 1 & 1) == 1);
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
        _buffer[bufIndex] |= 128 >>> _length % 8;
      }
      _length += 1;
    };
    return _this;
  };
  var qrNumber = function(data2) {
    var _mode = QRMode.MODE_NUMBER;
    var _data = data2;
    var _this = {};
    _this.getMode = function() {
      return _mode;
    };
    _this.getLength = function(buffer) {
      return _data.length;
    };
    _this.write = function(buffer) {
      var data3 = _data;
      var i = 0;
      while (i + 2 < data3.length) {
        buffer.put(strToNum(data3.substring(i, i + 3)), 10);
        i += 3;
      }
      if (i < data3.length) {
        if (data3.length - i == 1) {
          buffer.put(strToNum(data3.substring(i, i + 1)), 4);
        } else if (data3.length - i == 2) {
          buffer.put(strToNum(data3.substring(i, i + 2)), 7);
        }
      }
    };
    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i));
      }
      return num;
    };
    var chatToNum = function(c) {
      if ("0" <= c && c <= "9") {
        return c.charCodeAt(0) - "0".charCodeAt(0);
      }
      throw "illegal char :" + c;
    };
    return _this;
  };
  var qrAlphaNum = function(data2) {
    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data2;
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
          getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
          11
        );
        i += 2;
      }
      if (i < s.length) {
        buffer.put(getCode(s.charAt(i)), 6);
      }
    };
    var getCode = function(c) {
      if ("0" <= c && c <= "9") {
        return c.charCodeAt(0) - "0".charCodeAt(0);
      } else if ("A" <= c && c <= "Z") {
        return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
      } else {
        switch (c) {
          case " ":
            return 36;
          case "$":
            return 37;
          case "%":
            return 38;
          case "*":
            return 39;
          case "+":
            return 40;
          case "-":
            return 41;
          case ".":
            return 42;
          case "/":
            return 43;
          case ":":
            return 44;
          default:
            throw "illegal char :" + c;
        }
      }
    };
    return _this;
  };
  var qr8BitByte = function(data2) {
    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data2;
    var _bytes = qrcode2.stringToBytes(data2);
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
  var qrKanji = function(data2) {
    var _mode = QRMode.MODE_KANJI;
    var _data = data2;
    var stringToBytes = qrcode2.stringToBytesFuncs["SJIS"];
    if (!stringToBytes) {
      throw "sjis not supported.";
    }
    !(function(c, code) {
      var test = stringToBytes(c);
      if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
        throw "sjis not supported.";
      }
    })("\u53CB", 38726);
    var _bytes = stringToBytes(data2);
    var _this = {};
    _this.getMode = function() {
      return _mode;
    };
    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };
    _this.write = function(buffer) {
      var data3 = _bytes;
      var i = 0;
      while (i + 1 < data3.length) {
        var c = (255 & data3[i]) << 8 | 255 & data3[i + 1];
        if (33088 <= c && c <= 40956) {
          c -= 33088;
        } else if (57408 <= c && c <= 60351) {
          c -= 49472;
        } else {
          throw "illegal char at " + (i + 1) + "/" + c;
        }
        c = (c >>> 8 & 255) * 192 + (c & 255);
        buffer.put(c, 13);
        i += 2;
      }
      if (i < data3.length) {
        throw "illegal char at " + (i + 1);
      }
    };
    return _this;
  };
  var byteArrayOutputStream = function() {
    var _bytes = [];
    var _this = {};
    _this.writeByte = function(b) {
      _bytes.push(b & 255);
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
        _this.writeByte(s.charCodeAt(i));
      }
    };
    _this.toByteArray = function() {
      return _bytes;
    };
    _this.toString = function() {
      var s = "";
      s += "[";
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ",";
        }
        s += _bytes[i];
      }
      s += "]";
      return s;
    };
    return _this;
  };
  var base64EncodeOutputStream = function() {
    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = "";
    var _this = {};
    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 63));
    };
    var encode = function(n) {
      if (n < 0) {
      } else if (n < 26) {
        return 65 + n;
      } else if (n < 52) {
        return 97 + (n - 26);
      } else if (n < 62) {
        return 48 + (n - 52);
      } else if (n == 62) {
        return 43;
      } else if (n == 63) {
        return 47;
      }
      throw "n:" + n;
    };
    _this.writeByte = function(n) {
      _buffer = _buffer << 8 | n & 255;
      _buflen += 8;
      _length += 1;
      while (_buflen >= 6) {
        writeEncoded(_buffer >>> _buflen - 6);
        _buflen -= 6;
      }
    };
    _this.flush = function() {
      if (_buflen > 0) {
        writeEncoded(_buffer << 6 - _buflen);
        _buffer = 0;
        _buflen = 0;
      }
      if (_length % 3 != 0) {
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += "=";
        }
      }
    };
    _this.toString = function() {
      return _base64;
    };
    return _this;
  };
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
          throw "unexpected end of file./" + _buflen;
        }
        var c = _str.charAt(_pos);
        _pos += 1;
        if (c == "=") {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/)) {
          continue;
        }
        _buffer = _buffer << 6 | decode(c.charCodeAt(0));
        _buflen += 6;
      }
      var n = _buffer >>> _buflen - 8 & 255;
      _buflen -= 8;
      return n;
    };
    var decode = function(c) {
      if (65 <= c && c <= 90) {
        return c - 65;
      } else if (97 <= c && c <= 122) {
        return c - 97 + 26;
      } else if (48 <= c && c <= 57) {
        return c - 48 + 52;
      } else if (c == 43) {
        return 62;
      } else if (c == 47) {
        return 63;
      } else {
        throw "c:" + c;
      }
    };
    return _this;
  };
  var gifImage = function(width, height) {
    var _width = width;
    var _height = height;
    var _data = new Array(width * height);
    var _this = {};
    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };
    _this.write = function(out) {
      out.writeString("GIF87a");
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(128);
      out.writeByte(0);
      out.writeByte(0);
      out.writeByte(0);
      out.writeByte(0);
      out.writeByte(0);
      out.writeByte(255);
      out.writeByte(255);
      out.writeByte(255);
      out.writeString(",");
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);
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
      out.writeByte(0);
      out.writeString(";");
    };
    var bitOutputStream = function(out) {
      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;
      var _this2 = {};
      _this2.write = function(data2, length) {
        if (data2 >>> length != 0) {
          throw "length over";
        }
        while (_bitLength + length >= 8) {
          _out.writeByte(255 & (data2 << _bitLength | _bitBuffer));
          length -= 8 - _bitLength;
          data2 >>>= 8 - _bitLength;
          _bitBuffer = 0;
          _bitLength = 0;
        }
        _bitBuffer = data2 << _bitLength | _bitBuffer;
        _bitLength = _bitLength + length;
      };
      _this2.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };
      return _this2;
    };
    var getLZWRaster = function(lzwMinCodeSize) {
      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;
      var table = lzwTable();
      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i));
      }
      table.add(String.fromCharCode(clearCode));
      table.add(String.fromCharCode(endCode));
      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);
      bitOut.write(clearCode, bitLength);
      var dataIndex = 0;
      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;
      while (dataIndex < _data.length) {
        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;
        if (table.contains(s + c)) {
          s = s + c;
        } else {
          bitOut.write(table.indexOf(s), bitLength);
          if (table.size() < 4095) {
            if (table.size() == 1 << bitLength) {
              bitLength += 1;
            }
            table.add(s + c);
          }
          s = c;
        }
      }
      bitOut.write(table.indexOf(s), bitLength);
      bitOut.write(endCode, bitLength);
      bitOut.flush();
      return byteOut.toByteArray();
    };
    var lzwTable = function() {
      var _map = {};
      var _size = 0;
      var _this2 = {};
      _this2.add = function(key) {
        if (_this2.contains(key)) {
          throw "dup key:" + key;
        }
        _map[key] = _size;
        _size += 1;
      };
      _this2.size = function() {
        return _size;
      };
      _this2.indexOf = function(key) {
        return _map[key];
      };
      _this2.contains = function(key) {
        return typeof _map[key] != "undefined";
      };
      return _this2;
    };
    return _this;
  };
  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y));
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
    return "data:image/gif;base64," + base64;
  };
  return qrcode2;
})();
!(function() {
  qrcode.stringToBytesFuncs["UTF-8"] = function(s) {
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i = 0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 128) utf8.push(charcode);
        else if (charcode < 2048) {
          utf8.push(
            192 | charcode >> 6,
            128 | charcode & 63
          );
        } else if (charcode < 55296 || charcode >= 57344) {
          utf8.push(
            224 | charcode >> 12,
            128 | charcode >> 6 & 63,
            128 | charcode & 63
          );
        } else {
          i++;
          charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
          utf8.push(
            240 | charcode >> 18,
            128 | charcode >> 12 & 63,
            128 | charcode >> 6 & 63,
            128 | charcode & 63
          );
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };
})();
(function(factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof exports === "object") {
    module.exports = factory();
  }
})(function() {
  return qrcode;
});
;
function engine() {
  const { sin: sin2, cos: cos2, abs: abs2, hypot, random: random2, PI: PI2 } = Math, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function arenaMap(m) {
    return m >= 3 && m !== 5;
  }
  function create(map, humans, total, limit) {
    let arena = arenaMap(map), hunt = map === 7, stars = [], players = [], haz = [], pads = [], length = [154, 178, 201, 0, 0, 210][map] || 0;
    for (let i = 0; i < total; i++) {
      let human = humans[i], a = i * 2.4, d = 3 + i % 5;
      players.push({ facing: PI2, running: false, avatar: (i * 13 + map * 7) % cast.length, score: 0, shield: 0, wing: i % 7 === 0 ? 1 : 0, name: "", color: i % 10, ears: i % 3 !== 1, admin: false, ...human, bot: !human, x: arena ? cos2(a) * d : human ? 2 * (i - (humans.length - 1) / 2) : (i % 10 - 4.5) * 2.1, z: arena ? sin2(a) * d : human ? 0 : [2.25, -2, 4.35, -4][Math.floor(i / 10)], y: 0, v: 0, dx: 0, dz: 0, stun: 0, dash: 0, cool: 0, fly: false, gun: 0, lives: 3, rank: 0, boost: 0, immune: arena ? 2.5 : 0, speed: 8.6 + random2() * 2.4, steer: 0 });
    }
    if (map === 5) {
      for (let j = 0; j < 6; j++) {
        let z = 19 + j * 32;
        for (let x of [-8, 0, 8]) if (x !== (j % 3 - 1) * 8) pads.push({ x, z: z - 5, launch: true });
        haz.push({ kind: "gap", x: 0, z, w: 24, h: 0.18 });
        if (j % 2) for (let x of [-6, 6]) haz.push({ kind: "bar", x, z: z + 15, w: 11.8, h: 0.82, phase: j + x });
        else for (let x of [-7, 0, 7]) haz.push({ kind: "ball", x, z: z + 16, w: 3.3, h: 3, amp: 3, phase: j + x });
      }
    } else if (map === 6) {
      for (let j = 0; j < 7; j++) haz.push({ kind: "meteor", index: j, x: 0, z: 0, phase: j * 0.61, h: 1.15, w: 5 });
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
    } else if (hunt) {
      for (let j = 0; j < 12; j++) stars.push({ x: Math.cos(j * 2.4) * (3 + j % 3 * 3.3), z: Math.sin(j * 2.4) * (3 + j % 3 * 3.3), ready: 0 });
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
    } else if (!arena) {
      for (let j = 0, z = 16; z < length - 6; j++, z += 14 - map) {
        let type = (j + map) % 4;
        if (type === 0) {
          if (map === 1) for (let s of [-1, 1]) haz.push({ kind: "rail", z, x: s * 7.8, w: 8.4, h: 0.87 });
          else if (map === 2) haz.push({ kind: "rail", z, x: 0, w: 15, h: 0.78, amp: 4, phase: j });
          else haz.push({ kind: "rail", z, x: 0, w: 24, h: 0.82 });
        }
        if (type === 1) for (let s of [-1, 1]) haz.push({ kind: "ball", x: 6 * s, z, w: 3.3, h: 3, amp: 4, phase: s * 1.45 + j });
        if (type === 2 && map === 2) haz.push({ kind: "bar", x: 0, z, w: 20, h: 0.8, phase: j });
        if (type === 2 && map !== 2) for (let s of [-1, 1]) haz.push({ kind: "bar", x: s * 6, z, w: 11.8, h: 0.85, phase: j + s });
        if (type === 3) for (let s of [-1, 0, 1]) haz.push({ kind: "block", x: 8 * s, z, w: 4, h: 2.9, amp: 2.7, phase: j });
        pads.push({ x: ((j * 7 + map) % 5 - 2) * 4, z: z - 6 });
      }
    } else {
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
      if (map === 4) haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: PI2 / 2 });
      else haz.push({ kind: "wave", x: 0, z: 0, w: 24, h: 0.75 });
    }
    if (!arena) for (let j = 0; j < length - 10; j += 16) {
      for (let i of [-1, 1]) stars.push({ x: i * (j / 16 * 3 % 9 + 1), z: j + 7, ready: 0 });
    }
    let zones = [];
    if (map === 0) {
      for (let z of [37, 93, 135]) zones.push({ kind: "pond", x: 0, z, w: 24, len: 12 });
      for (let [i, b] of pads.entries()) if (i % 4 === 1) {
        b.launch = true;
        b.x = (i % 8 === 1 ? 1 : -1) * 5;
      }
    }
    if (map === 1) for (let i = 0; i < 6; i++) zones.push({ kind: "taffy", x: i % 2 ? -4 : 4, z: 22 + i * 26, w: 13, len: 7 });
    if (map === 2) for (let i = 0; i < 7; i++) zones.push({ kind: "wind", dir: i % 2 ? 1 : -1, x: 0, z: 23 + i * 25, w: 24, len: 8 });
    return { map, zones, arena, hunt, stars, players, haz, pads, length, limit, elapsed: -3, over: false, finished: 0, fx: [] };
  }
  function obstacle(h, g) {
    let t2 = g.elapsed;
    if (g.map === 4 && h.kind === "bar") return [2.65 * sin2(t2 * 0.85), 2.65 * cos2(t2 * 0.85), h.phase + t2 * (0.78 + Math.max(0, t2) * 9e-3)];
    if (g.map === 3 && h.kind === "wave") return [0, 12 * sin2(t2 * 0.79), 0.43 * sin2(t2 * 0.63)];
    if (h.kind === "meteor") {
      let k = (Math.max(0, t2) + h.phase) / 4.3, n = Math.floor(k), a = (n * 7 + h.index) * 2.4, r = 2 + (n * 5 + h.index * 3.4) % 8;
      return [r * cos2(a), r * sin2(a), 0, (k - n) * 4.3];
    }
    return [h.x + (h.amp ? sin2(t2 * (1.5 + g.map * 0.27) + h.phase) * h.amp : 0), h.kind === "wave" ? sin2(t2 * 0.82) * 12 : h.z, h.kind === "bar" ? h.phase + t2 * (g.arena ? 0.81 + Math.max(0, t2) * 0.012 : 1.7) : 0];
  }
  function hit(p, x, z, force, arena) {
    if (p.shield > 0) return;
    p.dx = x * force;
    p.dz = z * force;
    p.v = 6;
    p.stun = 0.42;
    p.immune = arena ? 1.8 : 1.1;
    p.dash = 0;
    p.boost = 0;
    if (arena) p.lives--;
  }
  function action(g, i, k) {
    let p = g.players[i];
    if (!p || p.rank || p.lives <= 0 || g.over || g.elapsed < 0 && k !== "fly") return;
    if (k === "fly" && p.admin) {
      p.fly = !p.fly;
      p.v = 0;
      return;
    }
    if (p.stun > 0) return;
    if (k === "jump" && p.y === 0) p.v = 10.7;
    if (k === "dive" && p.cool <= 0) {
      p.dash = 0.32;
      p.cool = 1.45;
    }
    if (p.admin && p.gun <= 0 && (k === "blast" || k === "pulse")) {
      let pulse = k === "pulse", near = g.players.filter((q) => q !== p && !q.rank && q.lives > 0).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z));
      if (!pulse && !near.length) return;
      p.gun = pulse ? 2.2 : 0.7;
      if (pulse) g.fx.push({ x: p.x, z: p.z, y: p.y, time: 0.43, pulse });
      for (let q of pulse ? near : near.slice(0, 1)) {
        let x = q.x - p.x, z = q.z - p.z, d = hypot(x, z) || 1;
        if (pulse && d > 8) continue;
        if (!pulse) g.fx.push({ x: p.x, z: p.z, y: p.y, X: q.x, Z: q.z, Y: q.y, time: 0.32, pulse });
        if (q.immune <= 0) hit(q, x / d, g.arena ? z / d : -1, 18, g.arena && !g.hunt);
      }
    }
  }
  function step(g, inputs2, dt) {
    if (g.over) return;
    g.elapsed += dt;
    if (g.elapsed < 0) return;
    let { arena, players, elapsed: t2 } = g;
    g.fx = g.fx.filter((f) => (f.time -= dt) > 0);
    let obstacles = g.haz.map((h) => obstacle(h, g));
    players.forEach((p, i) => {
      if (p.rank || p.lives <= 0) return;
      let input = inputs2[i] || {}, u = input.x || 0, w = input.z || 0;
      for (let k of ["shield", "stun", "immune", "cool", "dash", "boost", "gun"]) p[k] = Math.max(0, p[k] - dt);
      if (p.bot) {
        if (arena) {
          u = clamp((cos2(i * 2.4 + t2 * 0.42) * (4 + i % 5) - p.x) * 0.4, -1, 1);
          w = clamp((sin2(i * 2.4 + t2 * 0.42) * (4 + i % 5) - p.z) * 0.4, -1, 1);
          if (g.hunt) {
            let nearest = Infinity;
            for (let star of g.stars) if (star.ready <= t2) {
              let d = hypot(p.x - star.x, p.z - star.z);
              if (d < nearest) {
                nearest = d;
                u = star.x - p.x;
                w = star.z - p.z;
              }
            }
          }
          let danger = g.haz.some((h, j) => {
            let [x, z, a] = obstacles[j];
            return abs2((p.z - z) * cos2(a) - (p.x - x) * sin2(a)) < 1.8;
          });
          if (!p.y && danger && random2() < dt * (i % 3 ? 5 : 13)) action(g, i, "jump");
        } else {
          let n = g.haz.findIndex((h) => h.z > p.z);
          if (n >= 0) {
            let h = g.haz[n], d = h.z - p.z;
            if (h.h < 1 && d < (h.kind === "gap" ? 4.55 : 3.4) && !p.y && random2() < dt * 4) action(g, i, "jump");
            if (h.h >= 1 && d < 10) {
              let xs = obstacles.slice(n, n + (h.kind === "ball" ? 2 : 3)).map((o) => o[0]);
              if (xs.some((x) => abs2(p.x - x) < h.w / 2 + 0.85)) p.steer = abs2(p.x) > 10 ? -Math.sign(p.x) : xs.reduce((a, x) => abs2(p.x - x) < abs2(p.x - a) ? x : a, xs[0]) > p.x ? -1 : 1;
              else p.steer = 0;
            } else p.steer = sin2(i + t2) * 0.28;
            u = p.steer;
          }
        }
      }
      if (!p.stun) {
        let speed = (p.dash ? 18 : p.bot ? g.hunt ? 3.5 + i % 4 * 0.56 : p.speed * 0.89 : 11.6) + (p.boost ? 6 : 0);
        if (!arena && p.bot) w = 1;
        if (!arena && !p.shield && p.y < 0.22) for (let b of g.zones) {
          if (abs2(p.z - b.z) > b.len / 2 || abs2(p.x - b.x) > b.w / 2) continue;
          if (b.kind === "pond" && abs2(abs2(p.x) - 4.85) > 2.18) speed *= 0.48;
          if (b.kind === "wind") p.x += b.dir * 8 * dt;
          if (b.kind === "taffy") speed *= 0.43;
        }
        let len = hypot(u, w);
        if (len > 0.02) p.facing = Math.atan2(u, -w);
        p.running = len > 0.02 || p.dash > 0;
        if (p.dash && len === 0) {
          u = sin2(p.facing);
          w = -cos2(p.facing);
        }
        let norm = Math.max(1, len);
        p.x += u / norm * speed * dt;
        p.z += w / norm * speed * dt;
      }
      p.x += p.dx * dt;
      p.z += p.dz * dt;
      p.dx *= Math.exp(-4 * dt);
      p.dz *= Math.exp(-4 * dt);
      if (p.fly) {
        p.y = Math.min(4.5, p.y + dt * 13);
        p.v = 0;
      } else {
        p.v -= 27 * dt;
        p.y = Math.max(0, p.y + p.v * dt);
        if (!p.y) p.v = 0;
      }
      if (arena) {
        let r = hypot(p.x, p.z);
        if (r > 10.6) {
          p.x *= 10.6 / r;
          p.z *= 10.6 / r;
        }
      } else {
        p.z = Math.max(-10, p.z);
        p.x = clamp(p.x, -11.35, 11.35);
        for (let b of g.pads) if (p.y < 0.5 && !p.stun && abs2(b.x - p.x) < (b.launch ? 3 : 1.8) && abs2(b.z - p.z) < 1.35) {
          if (b.launch) {
            if (p.v <= 0) {
              p.v = 16;
              p.boost = 0.6;
            }
          } else if (!p.boost) p.boost = 0.92;
        }
        if (p.z >= g.length && g.finished < g.limit) {
          p.rank = ++g.finished;
          return;
        }
      }
      if (p.y < 2.6 && !p.stun) for (let [j, b] of g.stars.entries()) {
        if (t2 < b.ready || hypot(b.x - p.x, b.z - p.z) > 1.24) continue;
        p.score++;
        if (g.hunt) {
          b.ready = t2 + 2.4;
          let a = j * 2.4 + p.score * 1.94 + t2, r = 2 + (j * 7 + p.score * 2) % 8;
          b.x = r * cos2(a);
          b.z = r * sin2(a);
        } else {
          b.ready = 1e3;
          if (p.score % 3 === 0) {
            p.shield = 2.4;
            p.boost = 2.4;
          }
        }
      }
      if (!p.immune && !p.shield) for (let j = 0; j < g.haz.length; j++) {
        let h = g.haz[j];
        if (p.y > h.h) continue;
        let [x, z, a] = obstacles[j], dx = p.x - x, dz = p.z - z;
        let touch = h.kind === "meteor" ? obstacles[j][3] >= 3 && obstacles[j][3] < 3.33 && hypot(dx, dz) < 2.65 : h.kind === "gap" ? abs2(dz) < 2.25 : h.kind === "ball" ? hypot(dx, dz) < 1.93 : abs2(dx * cos2(a) + dz * sin2(a)) < h.w / 2 + 0.27 && abs2(dz * cos2(a) - dx * sin2(a)) < 0.68;
        if (touch && g.hunt) {
          p.score = Math.max(0, p.score - 1);
          hit(p, dx > 0 ? 1 : -1, dz > 0 ? 1 : -1, 9, false);
          break;
        }
        if (touch) {
          hit(p, dx > 0 ? 1 : -1, arena ? dz > 0 ? 1 : -1 : -1, arena ? 9 : 11, arena);
          break;
        }
      }
    });
    for (let i = 0; i < players.length; i++) for (let j = 0; j < i; j++) {
      let a = players[i], b = players[j];
      if (a.rank || b.rank || !a.lives || !b.lives || abs2(a.y - b.y) > 1.1) continue;
      let x = a.x - b.x, z = a.z - b.z, d = hypot(x, z) || 0.01;
      if (d < 0.65) {
        let f = (0.65 - d) * 0.38 / d;
        a.x += x * f;
        b.x -= x * f;
        a.z += z * f;
        b.z -= z * f;
        if (a.dash !== b.dash && (a.dash || b.dash)) {
          let q = a.dash ? b : a, s = a.dash ? -1 : 1;
          q.dx = s * x / d * 10;
          q.dz = s * z / d * 10;
        }
      }
    }
    let humans = players.filter((p) => !p.bot);
    g.over = g.hunt ? t2 >= 35 || players.some((p) => p.score >= 15) : arena ? t2 >= 35 || humans.every((p) => !p.lives) : g.finished >= g.limit || humans.every((p) => p.rank) || t2 >= 65;
  }
  function won(g, p) {
    return g.hunt ? p.score === Math.max(...g.players.map((q) => q.score)) : g.arena ? p.lives > 0 : !!p.rank && p.rank <= g.limit;
  }
  return { create, obstacle, step, action, arenaMap, won };
}
if (typeof module !== "undefined") module.exports = engine;
function flatHUD(g, p, a) {
  let progress = g.arena ? Math.max(a, 0) / 35 : p.z / g.length;
  $("fill").style.width = Math.min(100, Math.max(0, progress * 100)) + "%";
  let status = g.hunt ? duo ? g.players.slice(0, countLocal).map((r, i) => "P" + (i + 1) + " " + r.score + " \u2605").join("\u3000") : "\u2605 " + p.score + " / 15" : g.arena ? g.players.filter((q) => q.lives > 0).length + " left" : duo ? g.players.slice(0, countLocal).map((r, i) => "P" + (i + 1) + " " + r.score + " \u2605").join("\u3000") : p.shield ? "SHIELD " + p.shield.toFixed(1) + "s" : "\u2605 " + p.score % 3 + " / 3";
  $("status").textContent = status;
}
const sheet = document.createElement("canvas");
let pen = sheet.getContext("2d");
function useCanvas() {
  $("cosmos").after(sheet);
  sheet.setAttribute("aria-label", "Stuble Guys \u2022 Compatibility graphics");
  window.addEventListener("resize", fitCanvas);
  fitCanvas();
}
function fitCanvas() {
  let d = Math.min(data.quality, devicePixelRatio);
  sheet.width = innerWidth * d;
  sheet.height = innerHeight * d;
  sheet.style.width = innerWidth + "px";
  sheet.style.height = innerHeight + "px";
  pen.setTransform(d, 0, 0, d, 0, 0);
}
function oval(x, y, w, h, c, a = 0) {
  pen.fillStyle = c;
  pen.beginPath();
  pen.ellipse(x, y, w, h, a, 0, 2 * PI);
  pen.fill();
}
function poly(c, ...xy) {
  pen.beginPath();
  pen.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) pen.lineTo(xy[i], xy[i + 1]);
  pen.closePath();
  pen.fillStyle = c;
  pen.fill();
}
function line(c, w, x, y, u, v) {
  pen.beginPath();
  pen.strokeStyle = c;
  pen.lineWidth = w;
  pen.moveTo(x, y);
  pen.lineTo(u, v);
  pen.stroke();
}
function halo(x, y, r, c, w) {
  pen.beginPath();
  pen.arc(x, y, r, 0, PI * 2);
  pen.strokeStyle = c;
  pen.lineWidth = w;
  pen.stroke();
}
function mascot(d, x, y, size, anim = 0, back = false) {
  if (d.avatar !== 4) return drawExtra(d, x, y, size, anim, back);
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 127, size / 100);
  pen.rotate(d.stun ? d.stun * 13 : d.dash ? 0.8 : anim * 0.052);
  let c = colors[d.color], dark = "#172046";
  for (let s of [-1, 1]) {
    if (d.wing) for (let j = 0; j < 3; j++) {
      let tone = [white, white, "#48edff", "#ca64ff"][d.wing];
      oval(s * (34 - j * 3), -6 + j * 7, 20 - j * 2, 5, "#442e8a", s * (-0.65 + 0.16 * j));
      oval(s * (34 - j * 3), -8 + j * 7, 20 - j * 2, 4.3, tone, s * (-0.65 + 0.16 * j));
    }
    oval(s * 10, 40 + s * anim * 4, 10, 9, dark);
    oval(s * 10, 45 + s * anim * 4, 9, 3, white);
    oval(s * 21, 18 - s * anim * 5, 7, 14, c, -s * 0.42);
    if (d.ears) {
      poly(c, s * 11, -31, s * 26, -52, s * 29, -17);
      poly(pink, s * 16, -31, s * 24, -45, s * 25, -25);
    }
  }
  oval(0, 19, 19, 21, c);
  if (!back) oval(0, 22, 13, 14, white);
  oval(0, 8, 22, 7, "#16e4dc");
  let coat = pen.createRadialGradient(-12, -30, 2, 0, -15, 37);
  coat.addColorStop(0, "#fff7da");
  coat.addColorStop(0.4, c);
  coat.addColorStop(1, "#391e6377");
  oval(0, -15, 32, 29, c);
  oval(0, -15, 32, 29, coat);
  for (let s of [-1, 1]) oval(31 * s, -12, 4, 9, white);
  if (!back) {
    oval(0, -13, 28, 21, dark);
    oval(0, -21, 24, 12, "#243c71");
    for (let s of [-1, 1]) oval(s * 10, -13, 2.8, 6, "#8bfffe");
    oval(-14, -26, 5, 1.6, "#cdeaff", -0.4);
  } else {
    oval(0, -14, 13, 13, "#ffffff37");
    oval(0, -14, 7, 7, white);
  }
  if (d.admin) oval(23, 12, 6, 14, "#a84bff");
  if (d.shield > 0) halo(0, 0, 54, "#fff540", 4);
  pen.restore();
}
function flatPreview(color, wing, avatar) {
  let c = document.createElement("canvas");
  c.width = c.height = 200;
  let old = pen;
  pen = c.getContext("2d");
  mascot({ avatar, color, wing, ears: data.ears }, 100, 107, 168);
  pen = old;
  return c.toDataURL();
}
const pieceCache = /* @__PURE__ */ new Map();
function drawExtra(d, x, y, size, anim, back) {
  let id = d.avatar, col = colors[d.color], skin = skinOf(id, col), a = accent[id], k = [id, d.color, d.ears].join("/");
  if (!pieceCache.has(k)) pieceCache.set(k, equipment(id, col, d.ears).sort((a2, b) => a2[4] - b[4]));
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 104, size / 104);
  pen.rotate(d.stun ? 12 * d.stun : d.dash ? 0.72 : 0.09 * anim);
  for (let s of [-1, 1]) {
    if (d.wing) oval(19 * s, 4, 15, 5, [white, white, "#7dfaff", pink][d.wing], -s * 0.67);
    line(skin, 6, 6 * s, 14, 6 * s, 39);
    line(skin, 5, 10 * s, 6, 20 * s, 24 + anim * s * 6);
    oval(6 * s, 40 + anim * s * 3, 6, 5, col);
    oval(6 * s, 44 + anim * s * 3, 6, 2, a);
    oval(20 * s, 24 + anim * s * 6, id === 26 ? 6 : 3, id === 26 ? 6 : 3, id === 26 ? red : skin);
  }
  oval(0, 9, 11, 16, uniforms[id]);
  oval(0, 18, 10, 2.5, col);
  oval(0, 0, 12, 3, a);
  if (id >= 12 && id < 18) oval(0, 11, back ? 13 : 3, back ? 15 : 3, back ? purple : gold);
  oval(0, -14, 17, 16, skin);
  for (let [kind, c, x0, y0, z, w, h, l, r] of pieceCache.get(k)) {
    let dx = 29 * x0, dy = -14 - y0 * 29;
    pen.save();
    pen.translate(dx, dy);
    pen.rotate(-r);
    if (kind === "o") oval(0, 0, w * 29, h * 29, c);
    else if (kind === "p") poly(c, -w * 29, 14.5 * h, w * 29, 14.5 * h, 0, -14.5 * h);
    else {
      pen.fillStyle = c;
      let W = w * (kind === "b" ? 29 : 58);
      pen.fillRect(-W / 2, -14.5 * h, W, 29 * h);
    }
    pen.restore();
  }
  if (!back) {
    for (let s of [-1, 1]) {
      oval(s * 6, -13, 4.8, 6, white);
      oval(s * 5, -13, 2.5, 3.6, ink);
    }
    oval(0, -6, 3.2, 1.8, ink);
  }
  if (d.admin) oval(18, 8, 4, 10, "#a84bff");
  if (d.shield > 0) halo(0, 0, 48, "#fff540", 4);
  pen.restore();
}
function flatLobby() {
  let w = innerWidth, h = innerHeight, S = Math.min(w * 0.43, h * 0.455), x = w / 2, y = h * (w <= h ? 0.38 : 0.465);
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 17; i++) {
    let X = i * w / 16;
    oval(X, h * 0.68 + sin(i * 7) * h * 0.075, w * 0.124, h * 0.24, "#50c3a3");
    oval(X, h * 0.89, w * 0.14, h * (0.21 + 0.1 * cos(i * 5)), i % 2 ? "#126d51" : "#159363");
  }
  for (let s of [-1, 1]) for (let j = 0; j < 9; j++) oval(x + s * (S * 0.75 + j * w / 23), y + S * 0.52, 0.25 * S, 0.49 * S, j % 2 ? "#0b8862" : "#87d349", j * 2.4);
  for (let [o, r, c] of [[0.7, 0.84, "#754439"], [0.59, 0.88, "#349a3c"], [0.52, 0.84, "#cee858"], [0.53, 0.29, "#8fbc40"]]) oval(x, y + S * o, r * S, r * S * 0.25, c);
  mascot(data, x, y + sin(t * 2) * 3, S, 0.6 * sin(t * 2));
}
function flatGame() {
  let w = innerWidth, h = innerHeight, g = game, p = g.players[idx], a = g.elapsed;
  pen.clearRect(0, 0, w, h);
  let arena = g.arena, span = duo ? abs(p.z - g.players[1].z) : 0;
  let scale = Math.min(w / 26, h / (arena ? 30 : 29 + span)), x = w * 0.5, y = h * (arena ? 0.51 : duo ? 0.57 : 0.715);
  let center = arena ? 0 : duo ? bounds(g).mid : p.z;
  if (!arena && !duo) scale = Math.max(scale, Math.min(w / 17, h / 25));
  let focus = arena || duo ? 0 : Math.max(0, 12 - w / (2 * scale)) * p.x / 11.4;
  const X = (u) => x + (u - focus) * scale, Y = (z) => y + (center - z) * scale;
  let c = palettes[g.map][0];
  if (arena) {
    oval(x, y + scale * 0.55, 12 * scale, 12 * scale, "#171550");
    for (let i = 0; i < 6; i++) oval(x, y, (11.8 - 2 * i) * scale, (11.8 - 2 * i) * scale, i % 2 ? "#382069" : c);
    halo(x, y, 11.8 * scale, "#93fdff", scale * 0.28);
  } else {
    pen.fillStyle = c;
    pen.fillRect(X(-12), 0, 24 * scale, h);
    for (let j = Math.floor((center - h / scale) / 6) * 6; j < center + h / scale; j += 6) {
      if (j % 12) {
        pen.fillStyle = "#ffffff0e";
        pen.fillRect(X(-12), Y(j), scale * 24, 6 * scale);
      }
      for (let s of [-1, 1]) {
        line(j % 12 ? white : palettes[g.map][2], scale * 0.43, X(12 * s), Y(j), X(12 * s), Y(j - 6));
        line("#ffffff55", scale * 0.13, X(6 * s), Y(j), X(6 * s), Y(j - 2));
      }
    }
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) {
      pen.fillStyle = (i + j) % 2 ? white : ink;
      pen.fillRect(X(i - 12), Y(g.length + j), scale + 0.5, scale + 0.5);
    }
    for (let b of g.zones) {
      pen.fillStyle = b.kind === "pond" ? "#28bde4" : b.kind === "taffy" ? "#963d9c" : "#f76530";
      pen.fillRect(X(b.x - b.w / 2), Y(b.z + b.len / 2), scale * b.w, scale * b.len);
      if (b.kind === "pond") for (let s of [-1, 1]) for (let j = -4; j <= 4; j++) line(j % 2 ? "#ce793c" : "#ffb668", scale * 1.24, X(s * 4.85 - 2.18), Y(b.z + j * 1.3), X(s * 4.85 + 2.18), Y(b.z + j * 1.3));
      if (b.kind === "wind") for (let j = -3; j <= 3; j++) for (let s of [-1, 1]) line(white, 3, X(j * 3), Y(b.z + s), X(j * 3 + b.dir), Y(b.z));
    }
    for (let b of g.pads) {
      let xx = X(b.x), yy = Y(b.z);
      pen.fillStyle = b.launch ? "#0ddfff" : "#00c578";
      pen.fillRect(xx - scale * (b.launch ? 3 : 1.8), yy - 1.5 * scale, (b.launch ? 6 : 3.6) * scale, 3 * scale);
      for (let s of [-1, 1]) for (let i of [-0.7, 0.52]) line("#fcff94", 0.26 * scale, xx, yy + i * scale, xx + s * scale, yy + (i + 0.61) * scale);
    }
  }
  for (let b of g.haz) {
    let [u, z, r, phase] = sim.obstacle(b, g), xx = X(u), yy = Y(z);
    if (b.kind === "meteor") {
      if (phase < 0.95 || phase > 3.6 || a < 0) continue;
      halo(xx, yy, scale * 2.65, white, 0.09 * scale);
      let rad = scale * 2.6 * Math.min(1, (phase - 0.9) / 2.1);
      oval(xx, yy, rad, rad, "#ff2d4fc0");
      let dy = Math.max(0, 3 - phase) * 8 * scale;
      oval(xx, yy - dy, scale * 1.1, scale * 1.1, "#ff8219");
      oval(xx - scale * 0.4, yy - dy - scale * 0.4, scale * 0.46, scale * 0.46, gold);
    } else if (b.kind === "ball") {
      oval(xx, yy, 1.8 * scale, 1.8 * scale, pink);
      oval(xx, yy, 1.78 * scale, 0.35 * scale, white);
      oval(xx - 0.55 * scale, yy - 0.95 * scale, 0.43 * scale, 0.31 * scale, "#ffd8ee");
    } else {
      pen.save();
      pen.translate(xx, yy);
      pen.rotate(-r);
      let d = b.kind === "gap" ? 4.5 : b.kind === "block" ? 1.55 : 1;
      pen.fillStyle = b.kind === "block" ? blue : b.kind === "wave" ? "#ff6328" : pink;
      pen.fillRect(-b.w * scale * 0.5, -d * scale * 0.5, b.w * scale, d * scale);
      for (let j = 1 - b.w / 2; j < b.w / 2; j += 2) line("#fff9", scale * 0.32, (j - 0.22) * scale, -d * 0.46 * scale, (j + 0.22) * scale, d * 0.46 * scale);
      if (b.kind === "bar") oval(0, 0, 0.72 * scale, 0.72 * scale, gold);
      pen.restore();
    }
  }
  for (let b of g.stars) if (a < 0 || b.ready <= a) {
    let pts = [];
    for (let j = 0; j < 10; j++) {
      let r = (j % 2 ? 0.46 : 1) * scale;
      pts.push(X(b.x) + sin(j * PI / 5) * r, Y(b.z) - cos(j * PI / 5) * r);
    }
    poly("#ffe338", ...pts);
    pen.lineWidth = scale * 0.08;
    pen.strokeStyle = white;
    pen.stroke();
  }
  let order = g.players.map((q, i) => i).sort((i, j) => +g.players[j].bot - +g.players[i].bot);
  for (let i of order) {
    let q = g.players[i];
    if (q.lives <= 0) continue;
    let xx = X(q.x), yy = Y(q.z), v = yy - scale * (0.28 + q.y * 0.56);
    if (yy < -4 * scale || yy > h + 5 * scale) continue;
    oval(xx, yy + 0.5 * scale, 0.66 * scale, 0.34 * scale, "#120a5b80");
    if (q.boost || q.fly) line("#6dfff4", 0.44 * scale, xx, v, xx, yy + scale * 1.8);
    if (!q.bot) halo(xx, yy, 0.82 * scale, i === idx ? "#ffdf25" : "#47f6ff", 0.12 * scale);
    mascot(q, xx, v, scale * (q.bot ? 1.24 : 1.55), sin(t * 14 + i), !arena);
    if (!q.bot) {
      pen.textAlign = "center";
      pen.font = Math.max(12, scale * 0.52) + "px pop, sans-serif";
      pen.strokeStyle = ink;
      pen.lineWidth = 4;
      pen.fillStyle = i === idx ? "#ffea45" : white;
      let label = duo ? "P" + (i + 1) : i === idx ? "YOU" : q.name;
      pen.strokeText(label, xx, v - scale * 1.16);
      pen.fillText(label, xx, v - scale * 1.16);
    }
  }
  for (let f of g.fx) if (f.pulse) halo(X(f.x), Y(f.z), scale * 8 * (1 - f.time / 0.44), "#fe8eff", scale * 0.4);
  else line("#ffff36", scale * 0.24, X(f.x), Y(f.z), X(f.X), Y(f.Z));
}
const wingNames = ["Classic", "Nimbus", "Comet", "Dragon"];
const $ = (id) => document.getElementById(id), T = THREE, scene = new T.Scene(), cam = new T.PerspectiveCamera(49, 1, 0.1, 500);
let renderer, flat = false;
try {
  if (new URLSearchParams(location.search).has("lite")) throw Error("Lite mode");
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
} catch (e) {
  flat = true;
}
function switchFlat() {
  if (flat) return;
  flat = true;
  renderer.domElement.remove();
  $("labels").replaceChildren();
  useCanvas();
}
if (flat) sheet.hidden = false;
else {
  renderer.domElement.addEventListener("webglcontextlost", switchFlat);
  $("cosmos").after(renderer.domElement);
}
let data = { avatar: 0, color: 0, ears: true, cash: 100, xp: 0, owned: 4, claim: 0, quality: 1.5, audio: true, wins: 0 };
try {
  Object.assign(data, JSON.parse(localStorage.cloudcup));
} catch {
}
function save() {
  try {
    localStorage.cloudcup = JSON.stringify(data);
  } catch {
  }
  $("stats").innerHTML = "\u{1F3C6} " + data.wins + "\u3000" + coin + data.cash;
}
if (!data.vineEdition) {
  data.wing = 0;
  data.vineEdition = true;
}
data.wing ??= 0;
const coin = "<span class=coin>\u2605</span> ";
save();
let sound;
function beep(f) {
  if (!data.audio) return;
  try {
    sound ??= new AudioContext();
    let o = sound.createOscillator(), g = sound.createGain();
    o.frequency.value = f;
    o.connect(g);
    g.connect(sound.destination);
    g.gain.setValueAtTime(0.07, sound.currentTime);
    g.gain.exponentialRampToValueAtTime(1e-3, sound.currentTime + 0.19);
    o.start();
    o.stop(sound.currentTime + 0.2);
  } catch {
  }
}
const { sin, cos, PI, abs, random } = Math, colors = ["#ff6718", "#37e7af", "#ff4990", "#825bff", "#ffe22a", "#243464", "#18bcff", "#ff3049", "#fffbec", "#79ff1b"], names = ["Ember", "Mint", "Berry", "Iris", "Solar", "Midnight", "Glacier", "Cherry", "Cloud", "Volt"];
function group(parent) {
  let g = new T.Group();
  parent.add(g);
  return g;
}
const stage = group(scene), track = group(scene), sky = group(scene), sphere = new T.SphereGeometry(1, 18, 12), cube = new T.BoxGeometry(), disc = new T.CylinderGeometry(1, 1, 1, 48), cone = new T.ConeGeometry(1, 1, 5), mats = {};
function part(g, geo, c, x, y, z, a, b = a, d = a) {
  let m = new T.Mesh(geo, mats[c] ??= new T.MeshStandardMaterial({ color: c, roughness: 0.48 }));
  g.add(m);
  m.position.set(x, y, z);
  m.scale.set(a, b, d);
  return m;
}
const white = "#fffefa", ink = "#172149", pink = "#ff2878", blue = "#3850dc", gold = "#ffbf16";
scene.add(new T.HemisphereLight(16775935, 11779839, 1.92));
let sun = new T.DirectionalLight(16773075, 2.2);
sun.position.set(-5, 9, 5);
scene.add(sun);
scene.fog = new T.Fog(10086911, 32, 92);
const families = ["Crew", "On duty", "Legends", "Orbit", "Sports", "Festival"];
const cast = [
  "Remix",
  "Nia",
  "Miles",
  "Sunny",
  "Zip",
  "Rox",
  "Souffl\xE9",
  "Blaze",
  "Skipper",
  "Rivet",
  "Scout",
  "Ace",
  "Regal",
  "Stardust",
  "Steel",
  "Jingles",
  "Fjord",
  "Ruby",
  "Moonwalk",
  "Bolt",
  "Nitro",
  "Nova",
  "Pixel",
  "Abyss",
  "Powder",
  "Puck",
  "Knockout",
  "Rally",
  "Huddle",
  "Kickflip",
  "Fiesta",
  "Bunny Hop",
  "Dusty",
  "Hocus",
  "Captain",
  "Sphinx"
];
const accent = ["#36dfcf", "#ffba13", "#39efc5", "#ffdf23", "#82f9ff", "#ec49ab", "#d92a35", "#ffe549", "#ffcb21", "#ffcd24", "#995126", "#ff765e", "#ffcc24", "#ffdd22", "#e84336", "#05dbcf", "#ff922b", "#ffe155", "#4698ff", "#fb4562", "#54fcfb", "#68ffb5", "#ff51a4", "#ffd93c", "#40e1ef", "#56cbea", "#f04141", "#96dc28", "#fffafa", "#ffd528", "#ff60ae", "#ffa4cc", "#ffbe28", "#bf3966", "#e54a25", "#19c9de"];
const uniforms = [
  "#ff6718",
  "#38cedf",
  "#8131bd",
  "#e34262",
  "#ee8b22",
  "#321e5a",
  "#fff8e8",
  "#c32930",
  "#193672",
  "#ffc20a",
  "#3f8257",
  "#743d2d",
  "#c9194c",
  "#462ab5",
  "#7a92ab",
  "#c83c82",
  "#613f28",
  "#cc253c",
  "#fdfeff",
  "#637c96",
  "#173355",
  "#9a47bf",
  "#312744",
  "#129589",
  "#2280c9",
  "#20387a",
  "#161a38",
  "#eeeeea",
  "#bc2638",
  "#4f29bb",
  "#00a88e",
  "#fce4f0",
  "#945435",
  "#711897",
  "#203967",
  "#0f7385"
];
const tones = ["#ba643a", "#794132", "#562f25", "#ed9f68", "#a25433", "#ffb988", "#754132", "#c8784a", "#482424", "#eea47a", "#a35631", "#f7b484"];
const skinOf = (i, c) => [4, 18, 19, 20, 21, 23].includes(i) ? c : tones[i % tones.length];
const black = "#1c1a30", steel = "#9bb4cb", cream = "#fff5d7", red = "#e73042", aqua = "#3cebd9", purple = "#7445cc", brown = "#954f32";
const hairOf = (i) => ["#241832", "#201729", "#22162c", "#632b20", "#603225", "#4f2369"][i % 6];
const ringGeo = new T.TorusGeometry(1, 0.021, 8, 80);
if (!Number.isInteger(data.avatar) || !cast[data.avatar]) data.avatar = 0;
function equipment(i, c, ears) {
  const a = accent[i], hair = hairOf(i), parts = [];
  const shape = (k) => (col, x, y, z, w, h = w, d = w, r = 0) => parts.push([k, col, x, y, z, w, h, d, r]);
  const o = shape("o"), b = shape("b"), pin = shape("p"), band = shape("d");
  const pair = (fn) => {
    fn(-1);
    fn(1);
  };
  const brim = (color, w = 0.73, y = 0.32) => band(color, 0, y, 0, w, 0.087, w * 0.92);
  const dome = (color, y = 0.37) => o(color, 0, y, -0.055, 0.634, 0.349, 0.567);
  const jewel = (color, y = 0.348) => o(color, 0, y, 0.598, 0.116, 0.116, 0.063);
  const buttons = (color) => pair((s) => o(color, 0.586 * s, 0.016, -0.012, 0.14, 0.192, 0.18));
  const fins = (color, h = 0.55) => pair((s) => pin(color, s * 0.46, 0.54, 0, 0.178, h, 0.165, -s * 0.47));
  const peak = (color, y = 0.324) => o(color, 0.025, y, 0.392, 0.638, 0.063, 0.478);
  const stripe = (color, y = 0.307) => band(color, 0, y, -0.03, 0.615, 0.113, 0.556);
  const cap = (color) => {
    dome(color);
    stripe(color);
    peak(color);
  };
  const curls = () => {
    dome(hair);
    for (let j = 0; j < 10; j++) o(hair, 0.49 * cos(j * 0.63), 0.328 + 0.044 * sin(j * 5), 0.39 * sin(j * 0.63), 0.17);
  };
  const puff = (color, x, y, r) => o(color, x, y, 0, r);
  const visor = (color) => {
    o(ink, 0, 0.028, 0.272, 0.569, 0.376, 0.322);
    o(color, 0, 0.29, 0.472, 0.388, 0.034, 0.089);
  };
  switch (i) {
    case 0:
      curls();
      stripe(ink, 0.262);
      buttons(ink);
      pair((s) => {
        o(a, 0.678 * s, 0.017, 0, 0.102, 0.163, 0.148);
        o(cream, 0.751 * s, 0.017, 0, 0.046, 0.085, 0.075);
      });
      o(c, 0, 0.585, -0.027, 0.516, 0.173, 0.415);
      break;
    case 1:
      curls();
      pair((s) => {
        puff(gold, s * 0.42, 0.405, 0.21);
        for (let j = 0; j < 7; j++) o(hair, s * (0.58 + 0.11 * cos(j)), 0.56 + 0.13 * sin(j), 0.13 * cos(j * 3), 0.252);
        puff(gold, 0.588 * s, -0.148, 0.054);
      });
      break;
    case 2:
      curls();
      stripe(a, 0.245);
      pair((s) => b(a, s * 0.548, 0.25, -0.38, 0.14, 0.11, 0.4));
      break;
    case 3:
      cap(c);
      peak(a, 0.297);
      puff(c, 0, 0.722, 0.075);
      break;
    case 4:
      visor(a);
      if (ears) fins(c, 0.67);
      break;
    case 5:
      dome(hair);
      pair((s) => o(hair, s * 0.501, 0.027, -0.25, 0.196, 0.55, 0.26));
      o(a, -0.29, 0.42, 0.345, 0.224, 0.124, 0.134, 0.45);
      buttons(c);
      break;
    case 6:
      band(cream, 0, 0.525, 0, 0.53, 0.492, 0.498);
      stripe(white);
      for (let j = -2; j <= 2; j++) o(white, j * 0.221, 0.806 - 0.045 * j * j, 0, 0.293, 0.269, 0.412);
      break;
    case 7:
      dome(red);
      brim(red);
      b(gold, 0, 0.599, 0, 0.148, 0.23, 0.827);
      b(ink, 0, 0.395, 0.583, 0.28, 0.29, 0.085);
      jewel(gold, 0.41);
      break;
    case 8:
      dome(white, 0.405);
      stripe(ink);
      peak(ink, 0.278);
      jewel(a, 0.401);
      break;
    case 9:
      dome(a);
      brim(a, 0.679);
      for (let j = -1; j <= 1; j++) b("#eca108", j * 0.196, 0.62, 0, 0.102, 0.2, 0.73);
      break;
    case 10:
      dome(brown);
      brim("#c68d54", 0.801);
      stripe("#412837", 0.389);
      puff(brown, 0, 0.707, 0.072);
      break;
    case 11:
      dome(brown);
      buttons(brown);
      pair((s) => {
        o(gold, 0.245 * s, 0.437, 0.458, 0.212, 0.15, 0.13);
        o("#277d91", 0.245 * s, 0.437, 0.538, 0.161, 0.105, 0.081);
      });
      break;
    case 12:
      dome(hair);
      band(gold, 0, 0.437, 0, 0.558, 0.24, 0.523);
      for (let j = 0; j < 8; j++) {
        let x = sin(j * PI / 4) * 0.462, z = cos(j * PI / 4) * 0.462;
        pin(gold, x, 0.672, z, 0.154, 0.41, 0.135);
        o(j % 2 ? red : aqua, x, 0.868, z, 0.058);
      }
      jewel(red, 0.426);
      break;
    case 13:
      brim(purple, 0.83);
      pin(purple, 0.025, 0.694, -0.033, 0.568, 1.061, 0.531, -0.167);
      stripe(ink, 0.398);
      o(gold, 0.137, 1.197, 0, 0.097);
      jewel(gold);
      break;
    case 14:
      dome(steel);
      stripe(ink);
      buttons(steel);
      o(a, 0, 0.674, -0.169, 0.103, 0.247, 0.565);
      b(steel, 0, 0.213, 0.55, 0.076, 0.253, 0.085);
      break;
    case 15:
      dome(purple);
      stripe(gold);
      for (let j = -1; j <= 1; j++) {
        pin([red, a, pink][j + 1], j * 0.424, 0.6, 0, 0.213, 0.65, 0.25, -j * 0.82);
        puff(gold, 0.667 * j, j ? 0.81 : 0.96, 0.103);
      }
      break;
    case 16:
      dome(steel);
      stripe("#8e5239");
      pair((s) => {
        o(cream, 0.594 * s, 0.38, 0, 0.292, 0.127, 0.127, s * 0.39);
        pin(cream, s * 0.828, 0.592, 0, 0.126, 0.425, 0.126, -s * 0.26);
        o("#db6f21", s * 0.462, -0.272, 0, 0.128, 0.287, 0.135);
      });
      break;
    case 17:
      band(red, 0, 0.629, 0, 0.52, 0.756, 0.5);
      brim(ink, 0.644);
      brim(gold, 0.52, 0.906);
      jewel(gold, 0.56);
      break;
    case 18:
      o(white, 0, 0.095, -0.136, 0.69, 0.709, 0.596);
      visor(a);
      buttons(white);
      pair((s) => b(a, 0.673 * s, 0.04, 0, 0.122, 0.234, 0.205));
      break;
    case 19:
      b(steel, 0, 0.101, -0.063, 1.21, 1.02, 1.041);
      b(ink, 0, 0.011, 0.468, 1.064, 0.523, 0.075);
      buttons(a);
      band(ink, 0, 0.777, 0, 0.046, 0.375, 0.046);
      puff(red, 0, 0.969, 0.115);
      break;
    case 20:
      o(c, 0, 0.073, -0.1, 0.676, 0.668, 0.65);
      visor(a);
      stripe(a);
      b(white, 0, 0.61, -0.05, 0.173, 0.218, 0.7);
      buttons(black);
      break;
    case 21:
      visor(a);
      dome("#46268b");
      pair((s) => {
        band(purple, 0.343 * s, 0.672, 0, 0.051, 0.546, 0.051, -s * 0.46);
        puff(a, 0.47 * s, 0.91, 0.123);
      });
      buttons(a);
      break;
    case 22:
      dome(black);
      for (let j = -2; j <= 2; j++) b(j % 2 ? a : aqua, 0.165 * j, 0.706 - 0.094 * abs(j), 0, 0.148, 0.41, 0.312);
      buttons(a);
      break;
    case 23:
      o("#d58331", 0, 0.077, -0.093, 0.712, 0.683, 0.614);
      visor(a);
      buttons(gold);
      band(ink, 0, 0.763, 0, 0.181, 0.158, 0.181);
      brim(gold, 0.224, 0.842);
      break;
    case 24:
      dome("#365ac7", 0.448);
      stripe(a);
      puff(white, 0, 0.84, 0.168);
      b(ink, 0, 0.404, 0.503, 0.928, 0.211, 0.163);
      b("#66ddff", 0, 0.427, 0.596, 0.665, 0.107, 0.036);
      break;
    case 25:
      dome(white);
      stripe(a);
      buttons(ink);
      pair((s) => b(white, s * 0.486, 0.03, 0.277, 0.093, 0.553, 0.128));
      for (let j = 0; j < 2; j++) b(steel, 0, -0.166 - j * 0.114, 0.545, 0.999, 0.041, 0.062);
      break;
    case 26:
      dome(red);
      stripe(white, 0.313);
      buttons(red);
      pair((s) => o(red, s * 0.462, -0.174, 0.313, 0.132, 0.206, 0.128));
      break;
    case 27:
      curls();
      stripe("#b6ef32");
      peak(white, 0.32);
      break;
    case 28:
      dome(c);
      buttons(white);
      b(white, 0, 0.558, 0, 0.157, 0.321, 0.944);
      stripe(white);
      b(steel, 0, -0.252, 0.562, 1.028, 0.06, 0.04);
      break;
    case 29:
      dome(black, 0.428);
      stripe(a);
      peak(black, 0.27);
      pair((s) => o(white, s * 0.312, 0.497, 0.408, 0.079, 0.079, 0.06));
      break;
    case 30:
      curls();
      pin("#fa488f", -0.064, 0.815, 0, 0.402, 0.839, 0.398, 0.246);
      puff(gold, -0.17, 1.219, 0.115);
      band(aqua, 0, 0.599, 0, 0.375, 0.099, 0.37);
      break;
    case 31:
      dome(white);
      pair((s) => {
        o(white, s * 0.268, 0.751, 0, 0.147, 0.511, 0.132, -s * 0.202);
        o(a, s * 0.278, 0.828, 0.09, 0.079, 0.332, 0.058, -s * 0.202);
      });
      break;
    case 32:
      band(brown, 0, 0.517, 0, 0.538, 0.526, 0.514);
      brim(brown, 0.884);
      stripe("#532b26", 0.421);
      jewel(gold, 0.418);
      break;
    case 33:
      brim(black, 0.728);
      band(black, 0, 0.639, 0, 0.475, 0.727, 0.465);
      band(a, 0, 0.469, 0, 0.484, 0.148, 0.474);
      brim(black, 0.514, 1.017);
      break;
    case 34:
      dome(black);
      stripe(red);
      o(ink, 0, 0.483, 0.368, 0.798, 0.268, 0.18);
      jewel(gold, 0.502);
      o(white, -0.527, 0.731, 0.117, 0.09, 0.396, 0.12, 0.65);
      break;
    case 35:
      dome(gold);
      stripe("#127497");
      pair((s) => {
        b(gold, s * 0.546, -0.069, -0.111, 0.224, 0.895, 0.552, s * 0.176);
        for (let j = 0; j < 3; j++) b("#087998", s * (0.54 + j * 0.043), 0.192 - j * 0.233, -0.063, 0.234, 0.077, 0.572, s * 0.176);
      });
      jewel(red, 0.346);
  }
  return parts;
}
const leafGeo = new T.SphereGeometry(1, 10, 7);
function runner(parent, i) {
  let root = group(parent), body = group(root), r = { root, body, legs: [], arms: [] };
  dress(r, { color: i, ears: true, wing: 0, avatar: i % cast.length });
  return r;
}
function dress(r, d = data) {
  const id = d.avatar ?? data.avatar, shirt = colors[d.color], skin = skinOf(id, shirt), a = accent[id], family = Math.floor(id / 6);
  const stamp = [id, d.color, d.ears, d.wing].join("_");
  if (stamp === r.stamp) return;
  r.stamp = stamp;
  setWings(r, d.wing ?? 0);
  if (r.rig) r.rig.scale.set(0.68, 0.8, 0.8);
  r.body.clear();
  r.arms = [];
  r.legs = [];
  let body = r.body;
  const ball = (c, ...args) => part(body, sphere, c, ...args);
  ball(id === 0 ? shirt : uniforms[id], 0, 1.12, 0, 0.375, 0.56, 0.303);
  if (id > 0) ball(shirt, 0, 0.915, 0, 0.365, 0.086, 0.302);
  ball(ink, 0, 0.81, 0, 0.37, 0.23, 0.31);
  ball(a, 0, 1.39, 0, 0.39, 0.088, 0.333);
  ball(skin, 0, 1.59, 0, 0.19, 0.3, 0.18);
  if (family === 0) {
    part(body, cube, white, 0, 1.142, 0.291, 0.122, 0.315, 0.034).rotation.z = -0.51;
    ball(a, 0, 1.147, -0.235, 0.282, 0.336, 0.132);
  }
  if (family === 1) {
    ball([white, red, ink, gold, "#794f29", brown][id - 6], 0, 1.165, -0.047, 0.396, 0.354, 0.339);
    for (let j = 0; j < 2; j++) ball(a, 0, 1.24 - j * 0.153, 0.311, 0.048);
    for (let s of [-1, 1]) ball(cream, s * 0.23, 1.279, 0.226, 0.064, 0.138, 0.056).rotation.z = s * 0.49;
  }
  if (family === 2 || id === 33 || id === 35) {
    part(body, cube, [purple, "#2e1b7b", red, "#662b9c", brown, red][id - 12] || ink, 0, 0.942, -0.338, 0.788, 0.926, 0.088).rotation.x = 0.19;
    ball(gold, 0, 1.372, 0.328, 0.122);
    ball(a, 0, 1.372, 0.407, 0.068);
  }
  if (family === 3) {
    let shell = [white, steel, ink, purple, ink, "#b57537"][id - 18];
    part(body, cube, shell, 0, 1.094, -0.285, 0.611, 0.616, 0.276);
    for (let j = 0; j < 3; j++) part(body, cube, a, 0, 0.939 + 0.154 * j, -0.43, 0.391, 0.061, 0.051);
    ball(shell, 0, 1.295, 0, 0.444, 0.191, 0.308);
    ball(a, 0, 1.228, 0.296, 0.112);
  }
  if (family === 4) {
    for (let s of [-1, 1]) part(body, cube, white, s * 0.078, 1.138, 0.296, 0.069, 0.246, 0.04);
    ball(a, 0, 1.042, -0.027, 0.391, 0.057, 0.33);
  }
  if (family === 5) {
    for (let s of [-1, 1]) ball(a, 0.112 * s, 1.322, 0.303, 0.137, 0.095, 0.041).rotation.z = 0.55 * s;
    ball(ink, 0, 1.322, 0.36, 0.058);
    ball(a, 0, 0.923, 0, 0.379, 0.069, 0.308);
    if (id === 31) ball(white, 0, 0.78, -0.33, 0.156);
  }
  let head = group(body);
  r.head = head;
  head.position.y = 2.02;
  head.rotation.z = -0.07;
  function dot(c, ...args) {
    return part(head, sphere, c, ...args);
  }
  dot(skin, 0, 0, 0, 0.583, 0.564, 0.519);
  for (let [kind, col, x, y, z, w, h, l, rot] of equipment(id, shirt, d.ears)) part(head, { o: sphere, p: cone, d: disc, b: cube }[kind], col, x, y, z, w, h, l).rotation.z = rot;
  let masked = [4, 18, 19, 20, 21, 23].includes(id);
  for (let s of [-1, 1]) {
    if (!masked) dot(skin, s * 0.551, -0.06, 0, 0.103, 0.145, 0.117);
    let z = masked ? 0.575 : 0.482;
    dot(white, s * 0.196, 0.026, z, 0.158, s === 1 ? 0.207 : 0.183, 0.089);
    dot("#23172c", s * 0.17 + 0.023, -2e-3, z + 0.074, 0.081, 0.118, 0.047);
    dot(white, s * 0.17 + 3e-3, 0.048, z + 0.114, 0.026);
    if (!masked) dot("#f98163", s * 0.34, -0.124, 0.411, 0.079, 0.034, 0.022);
    let arm = group(body);
    r.arms.push(arm);
    arm.position.set(s * 0.31, 1.285, 0);
    arm.rotation.z = s * 0.455;
    part(arm, disc, family === 3 ? ink : skin, 0, -0.326, 0, 0.085, 0.628, 0.084);
    part(arm, sphere, shirt, 0, -0.092, 0, 0.124, 0.166, 0.14);
    if (family === 1 || family === 3 || family === 4) part(arm, disc, a, 0, -0.482, 0, 0.118, 0.103, 0.118);
    part(arm, sphere, id === 26 ? red : family === 3 ? a : skin, 0, -0.653, 0.035, 0.136, 0.158, 0.12).scale.multiplyScalar(id === 26 ? 1.49 : 1);
    let leg = group(body);
    leg.position.set(s * 0.162, 0.76, 0);
    r.legs.push(leg);
    part(leg, disc, family === 3 ? ink : skin, 0, -0.296, 0, 0.101, 0.584, 0.094);
    part(leg, disc, white, 0, -0.45, 0, 0.114, 0.2, 0.108);
    part(leg, sphere, shirt, 0, -0.594, 0.074, 0.152, 0.156, 0.254);
    part(leg, sphere, a, 0, -0.689, 0.074, 0.158, 0.067, 0.266);
  }
  dot(ink, 0, -0.198, masked ? 0.56 : 0.492, 0.118, 0.079, 0.032);
  dot("#ff738a", 0.014, -0.235, masked ? 0.583 : 0.515, 0.067, 0.031, 0.017);
}
let hero = runner(stage, 0);
dress(hero);
function grove(parent, x, y, z, k, front = false) {
  let g = group(parent);
  g.position.set(x, y, z);
  g.scale.setScalar(k);
  for (let i = 0; i < 6; i++) {
    let a = i * 2.4, b = part(g, leafGeo, ["#007f66", "#34b951", "#91cf34", "#16a485"][i % 4], 0.64 * cos(a), 0.53 + 0.36 * sin(i * 7), 0.52 * sin(a), 0.36, 1.04, 0.28);
    b.rotation.order = "YXZ";
    b.rotation.y = -a;
    b.rotation.z = -0.88 - 0.42 * cos(i * 5);
  }
  if (front) {
    for (let j = 0; j < 5; j++) part(g, leafGeo, "#ff6044", 0.208 * cos(1.256 * j), 0.875 + 0.208 * sin(1.256 * j), 0.83, 0.142, 0.147, 0.11);
    part(g, leafGeo, gold, 0, 0.88, 0.935, 0.123);
  }
  return g;
}
const island = group(stage);
for (let [y, r, c, h] of [[-0.65, 2.03, "#603737", 1.12], [-0.265, 2.135, "#91482a", 0.26], [-0.155, 2.17, "#42953c", 0.23], [-0.077, 2.165, "#98d934", 0.15], [8e-3, 1.94, "#c1e86a", 0.03], [0.025, 0.707, "#79b546", 0.037]]) part(island, disc, c, 0, y, 0, r, h, r);
for (let i = 0; i < 32; i++) {
  let a = i * 0.19635;
  part(island, leafGeo, i % 2 ? "#3eac42" : "#83ce37", 2.02 * sin(a), -0.205, 2.02 * cos(a), 0.24, 0.12, 0.48).rotation.set(0.72, a, 0, "YXZ");
  if (i % 3 === 1) part(island, leafGeo, white, sin(a) * 1.55, 0.045, cos(a) * 1.55, 0.065, 0.041, 0.08);
}
for (let s of [-1, 1]) {
  grove(island, s * 1.57, 0.02, -0.33, 0.38, true);
  grove(island, s * 2.61, -1.17, -0.62, 1.27, true);
  grove(island, s * 3.45, -1.2, 0.43, 1.27);
  for (let j = 0; j < 4; j++) {
    let g = group(island);
    g.position.set(s * (3.94 + j * 3), -2, -5 - j * 1.8);
    part(g, disc, "#915134", 0, 2.56, 0, 0.195, 6, 0.214).rotation.z = s * 0.15;
    for (let h = 0; h < 7; h++) {
      let a = h * 0.897;
      part(g, leafGeo, ["#087c59", "#70bc24", "#159556"][h % 3], -s * 0.42 + cos(a), 5.56 + 0.36 * sin(3 * a), sin(a), 1.56, 0.245, 0.538).rotation.set(0, -a, 0.21 * cos(h * 5), "YXZ");
    }
  }
}
const clouds = group(sky);
for (let j = 0; j < 12; j++) {
  let x = (j - 6) * 5.3, y = 0.2 + sin(j * 2) * 1.36;
  part(clouds, sphere, "#49c8b5", x, -5, -21, 5, 6 + y, 5);
  for (let k = -1; k <= 1; k++) part(clouds, sphere, "#fffce5", x + 1.62 * k, 4.7 + sin(j * 1.5) * 2, -26, 2, 1.25 - k * k * 0.53, 2);
}
const icons = { skins: "M12 0a6 6 0 1 0 .01 0M2 23v-3q0-6 10-6t10 6v3z", wing: "M1 2q16 3 21 12l-2 7-11-2-3-4 8 1-10-4-2-4 12 4L2 6Z", shop: "M3 10h18v11H3z M2 3h20l2 6H0z", suit: "M8 2q4 6 8 0l8 4-3 6-3-1v11H6V11l-3 1-3-6z", star: "M12 0l4 8 8 1-6 6 2 9-8-5-8 5 2-9-6-6 8-1z", help: "M12 0a12 12 0 1 0 .01 0M6.5 8c0-7 12-7 12 0 0 4-5 4-5 7h-3c0-5 4.5-5 4.5-7 0-3-5-3-5 0zM10 17h4v4h-4z", friends: "M8 2a4.5 4.5 0 1 0 .1 0M0 21v-3a8 6 0 0 1 16 0v3zM18 4a3.6 3.6 0 1 0 .1 0M16 13q8-2 8 7h-6q0-5-2-7" };
for (let b of document.querySelectorAll("[data-icon]")) b.innerHTML = '<svg viewBox="0 0 24 24"><path fill="' + (b.dataset.icon === "star" ? gold : white) + '" fill-rule="evenodd" d="' + icons[b.dataset.icon] + '"/></svg> ' + b.innerText;
const sim = engine(), maps = ["Canopy Creek", "Berry Blast", "Sunset Rush", "Wave Island", "Disco Spin", "Neon Circuit", "Meteor Bay", "Star Scramble"], modesList = ["Sky Cup", ...maps];
const genre = (i) => i === -1 ? "Cup" : i === 7 ? "Star hunt" : sim.arenaMap(i) ? "Survival" : "Race";
let mode = data.stubleMap ?? data.vineMap ?? 0, soloAdmin = false, t = 0, level = 0, game, playing = false, paused = false, duo = false, room = null, socket = null, online = false, idx = 0, keys = {}, resultOpen = false, fun = false, choice = 0;
data.suits ??= names.map((_, i) => i < data.owned);
for (let i = 0; i < names.length; i++) data.suits[i] ??= false;
function dialog(title, html, close = "Back", action = "hide()", wide = false) {
  $("veil").hidden = false;
  $("panel").className = wide ? "wide" : "";
  $("panel").innerHTML = "<h2>" + title + "</h2>" + html + (close ? '<div><button class=gold onclick="' + action + '">' + close + "</button></div>" : "");
  $("panel").scrollTop = 0;
}
function hide() {
  $("veil").hidden = true;
  refresh();
}
function refresh() {
  save();
  dress(hero);
  $("tag").innerText = cast[data.avatar] + "\u3000\xB7\u3000Skins\u3000\u203A";
  $("modeText").innerHTML = "<span><small>" + genre(mode) + " \xB7 Map</small>" + modesList[mode + 1] + "</span>";
  $("art").style.filter = "hue-rotate(" + [0, 245, 295, 45, 130, 162, 255, 55][Math.max(0, mode)] + "deg)";
  $("admin").innerText = soloAdmin ? "★ Solo powers" : "Solo powers";
}
refresh();
function btn(label, action, cls = "") {
  return '<button class="' + cls + '" onclick="' + action + '">' + label + "</button>";
}
function pick(i) {
  mode = i;
  data.stubleMap = i;
  hide();
}
const previews = {};
function preview(i, wing = data.wing, avatar = data.avatar) {
  if (flat) return flatPreview(i, wing, avatar);
  let key = i + "-" + data.ears + "-" + wing + "-" + avatar;
  if (!previews[key]) {
    let c = document.createElement("canvas");
    c.width = 220;
    c.height = 220;
    for (let b of batches.values()) b.visible = false;
    let was = sky.visible, context = c.getContext("2d"), rot = hero.body.rotation.y, py = hero.body.position.y;
    hero.body.rotation.y = -0.32;
    hero.body.position.y = 0;
    dress(hero, { color: i, ears: data.ears, wing, avatar });
    sky.visible = false;
    for (let child of stage.children) if (child !== hero.root) child.visible = false;
    let camera = new T.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 1.86, 5.85);
    camera.lookAt(0, 1.65, 0);
    renderer.setSize(220, 220, false);
    renderer.render(scene, camera);
    context.drawImage(renderer.domElement, 0, 0);
    stage.children.forEach((o) => o.visible = true);
    sky.visible = was;
    hero.body.rotation.y = rot;
    hero.body.position.y = py;
    dress(hero);
    previews[key] = c.toDataURL();
    resize();
  }
  return previews[key];
}
const price = [0, 0, 0, 0, 100, 150, 125, 175, 200, 100];
function catalog(store, msg = "") {
  let cards = names.map((name, i) => {
    let owned = data.suits[i], label = i === data.color ? "\u2713 Equipped" : owned ? "Equip" : coin + price[i];
    if (store ? i < 4 : !owned) return "";
    return '<div class=card style="background:radial-gradient(circle at 50% 40%,' + colors[i] + ',#3b338f 80%)"><small>' + (owned ? "OWNED" : price[i] >= 150 ? "EPIC" : "RARE") + '</small><img src="' + preview(i) + '">' + name + btn(label, "selectSuit(" + i + "," + store + ")", owned ? "teal" : "gold") + "</div>";
  }).join("");
  dialog(store ? "Color shop" : "My colors", "<div>" + coin + data.cash + "\u3000" + btn(store ? "My colors" : "Shop", store ? "locker()" : "shop()", "pink") + "</div><small>" + (msg || (store ? "Buy with race coins \u2022 Tap a price to review" : "Choose a team color for " + cast[data.avatar])) + "</small>" + (store || data.avatar !== 4 ? "" : btn("Helmet \u2022 " + (data.ears ? "Fox" : "Orb"), "data.ears=!data.ears;refresh();locker()", "purple")) + "<div class=grid>" + cards + "</div>", "Done", "hide()", true);
}
function shop() {
  catalog(true);
}
function locker() {
  catalog(false);
}
function selectSuit(i, store) {
  if (data.suits[i]) {
    data.color = i;
    beep(660);
    refresh();
    catalog(store);
    return;
  }
  let cost = price[i];
  dialog(names[i], '<img style="height:27vh" src="' + preview(i) + '"><p>Balance\u3000' + coin + data.cash + "</p>" + (cost > data.cash ? "Earn " + (cost - data.cash) + " more coins by playing." : btn("Buy & equip \u2022 " + coin + cost, "buy(" + i + ")", "teal")), "Shop", "shop()");
}
function buy(i) {
  if (data.suits[i] || data.cash < price[i]) return;
  data.cash -= price[i];
  data.suits[i] = true;
  selectSuit(i, true);
}
function records() {
  dialog("Personal bests", maps.map((name, i) => {
    let x = data.records?.[i];
    return "<div class=score>" + name + "<strong>" + (x == null || x === 99 ? "\u2014" : i === 7 ? x + " \u2605" : sim.arenaMap(i) ? x + " \u2665" : "#" + x) + "</strong></div>";
  }).join(""), "Back", "passMenu()");
}
function passMenu() {
  dialog("Sky Pass", btn("Personal bests", "records()", "purple") + "<p>" + data.xp + " XP \u2022 Level " + Math.floor(data.xp / 100) + '</p><progress max=100 value="' + data.xp % 100 + '"></progress><p>Earn 50 coins every 100 XP.</p>' + (data.xp >= 100 * (data.claim + 1) ? btn("Claim 50 " + coin, "data.claim++;data.cash+=50;save();passMenu()", "teal") : "Next reward in " + (100 - data.xp % 100) + " XP"));
}
function switchView() {
  let u = new URL(location.href);
  if (flat) u.searchParams.delete("lite");
  else u.searchParams.set("lite", "1");
  location.assign(u.href);
}
function settings() {
  dialog("Settings", btn("Switch to " + (flat ? "3D" : "Lite"), "switchView()") + btn("Sound \u2022 " + (data.audio ? "On" : "Off"), "data.audio=!data.audio;save();settings()") + btn("Graphics \u2022 " + (data.quality === 1 ? "Fast" : "High"), "data.quality=data.quality===1?1.5:1;resize();save();settings()"));
}
function help() {
  dialog("How to play", "<p>Race \u2022 Move with WASD, arrows or the joystick. Use the wooden bridges to avoid slow water. Dodge purple syrup and watch for crosswinds. Collect three stars to activate a speed shield. On Neon Circuit, jump the pink plasma or use cyan launch pads.</p><p>Survival \u2022 Move freely. Dodge spinning beams and waves for 35 seconds. Three hits and you\u2019re out. Avoid the red meteor targets.</p><p>Star Scramble \u2022 First to 15 stars or highest score at 35s. Jump the bar to avoid losing a star.</p><p>WASD or arrows \u2022 Space to jump \u2022 Shift to dive<br>On touchscreens use the round buttons.</p><small>Tap Skins to choose from 36 runners. Up to three players can share a keyboard.</small>");
}
function adminMenu(net = false, msg = "") {
  if (!net && soloAdmin) return dialog("Admin enabled", "<p>F \u2022 Toggle flight<br>Q \u2022 Blast the nearest rival<br>E \u2022 Push everyone within 8 meters</p><small>Solo only \u2022 No rewards with powers</small>" + btn("Disable", "soloAdmin=false;hide()", "pink"));
  dialog("Admin access", "<small>" + (net ? "Ask the room host for the powers key." : "Solo powers \u2022 Private rooms use a different key.") + '</small><input id=pin type=password placeholder="Enter code" maxlength=12><small>' + msg + "</small>" + btn("Unlock", "unlock(" + net + ")", "purple"), "Back", net ? "roomView()" : "hide()");
  $("pin").onkeydown = (e) => {
    if (e.key === "Enter") unlock(net);
  };
  $("pin").focus();
}
function unlock(net) {
  let key = $("pin").value.trim().toUpperCase();
  if (net) send({ type: "unlock", key });
  else if (key === "SKY42") {
    soloAdmin = true;
    refresh();
    adminMenu();
  } else adminMenu(false, "Incorrect code");
}
function options() {
  return '<select id=choice onchange="choice=+this.value">' + maps.map((n, i) => '<option value="' + i + '" ' + (choice === i ? "selected" : "") + ">" + genre(i) + " \u2022 " + n + "</option>").join("") + "</select>";
}
function friends() {
  choice = Math.max(0, mode);
  crew = [data.avatar, ...[1, 2, 0].filter(i => i !== data.avatar)].slice(0, 3);
  dialog('Play with friends', '<small>Online on separate devices, or together on one keyboard.</small>' + btn('Create online room', 'createMenu()', 'teal') + btn('Join with a code', 'joinMenu()', 'purple') + btn('One keyboard · 2–3 players', 'localMenu()', 'gold'));
}
function avatarMenu(slot = -1, tab = Math.floor((slot < 0 ? data.avatar : crew[slot]) / 6)) {
  let current = slot < 0 ? data.avatar : crew[slot], tint = slot < 0 ? data.color : (data.color + 2 * slot) % 10, wing = slot < 1 ? data.wing : 0;
  let tabs = families.map((name, i) => btn(name, "avatarMenu(" + slot + "," + i + ")", tab === i ? "gold" : "")).join("");
  let cards = cast.slice(6 * tab, 6 * tab + 6).map((name, i) => {
    let n = tab * 6 + i;
    return '<button class="skinTile ' + (current === n ? "wearing" : "") + '" aria-pressed="' + (n === current) + '" onclick="equipSkin(' + slot + "," + n + ')" style="--shade:' + ["#097966", "#21628c", "#7248a7", "#263272", "#bd4e47", "#ad367a"][tab] + '"><img alt="" src="' + preview(tint, wing, n) + '"><span>' + (current === n ? "\u2713 " : "") + name + "</span></button>";
  }).join("");
  dialog(slot < 0 ? "Skins" : "Player " + (slot + 1) + " skins", "<small>36 unlocked\u3000\xB7\u3000Wearing " + cast[current] + "</small><div class=tabs>" + tabs + "</div><div class=skins>" + cards + "</div>" + btn("Surprise me", "equipSkin(" + slot + ",(" + current + "+1+Math.floor(Math.random()*35))%36)", "teal") + btn("Back", slot < 0 ? "hide()" : "localMenu()"), "", "", true);
}
function equipSkin(slot, id) {
  if (slot < 0) {
    data.avatar = id;
    hide();
  } else {
    crew[slot] = id;
    localMenu();
  }
}
let countLocal = 2, crew = [data.avatar, 1, 2];
function localMenu() {
  let slots = crew.slice(0, countLocal).map((a, i) => '<button onclick="swapRunner(' + i + ')"><img style="width:2.8em;display:block;margin:auto" src="' + preview((data.color + 2 * i) % 10, i ? 0 : data.wing, a) + '">P' + (i + 1) + " \xB7 " + cast[a] + "</button>").join("");
  dialog("One keyboard", btn("2 players", "countLocal=2;localMenu()", countLocal === 2 ? "gold" : "") + btn("3 players", "countLocal=3;localMenu()", countLocal === 3 ? "gold" : "") + "<div>" + slots + "</div><small>Tap a player to choose a skin</small>" + options() + "<div id=controls><small>Move / Jump / Dive</small><p>P1\u3000WASD / Space / Left Shift</p><p>P2\u3000Arrows / Enter / Right Shift</p>" + (countLocal === 3 ? "<p>P3\u3000IJKL / U / O</p>" : "") + "</div>" + btn("Start", "localStart()", "teal"), "Back", "hide()");
}
function swapRunner(i) {
  avatarMenu(i);
}
function localStart() {
  online = false;
  idx = 0;
  duo = true;
  let n = choice === 7 ? 8 : sim.arenaMap(choice) ? 16 : 32;
  begin(sim.create(choice, crew.slice(0, countLocal).map((avatar, i) => ({ color: (data.color + i * 2) % 10, avatar, ears: data.ears, wing: i ? 0 : data.wing, name: "P" + (i + 1) })), n, n / 2));
}
const joy = { x: 0, z: 0, id: null };
function releaseStick() {
  joy.x = joy.z = 0;
  joy.id = null;
  $("nub").style.transform = "";
  move();
}
function steer(e) {
  if (joy.id !== e.pointerId) return;
  let b = $("stick").getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5, m = Math.max(0.3, Math.hypot(x, y));
  joy.x = Math.abs(x) < 0.045 ? 0 : x / m;
  joy.z = Math.abs(y) < 0.045 ? 0 : -y / m;
  $("nub").style.transform = "translate(" + x / m * 58 + "%," + y / m * 58 + "%)";
  move();
}
$("stick").onpointerdown = (e) => {
  joy.id = e.pointerId;
  $("stick").setPointerCapture(e.pointerId);
  steer(e);
};
$("stick").onpointermove = steer;
$("stick").onlostpointercapture = releaseStick;
function inputs() {
  let hit = (k) => keys[k] ? 1 : 0;
  let arrows = { x: hit("ArrowRight") - hit("ArrowLeft"), z: hit("ArrowUp") - hit("ArrowDown") };
  let wasd = { x: hit("KeyD") - hit("KeyA"), z: hit("KeyW") - hit("KeyS") };
  return [duo ? wasd : { x: joy.x || wasd.x || arrows.x, z: joy.z || wasd.z || arrows.z }, arrows, { x: hit("KeyL") - hit("KeyJ"), z: hit("KeyI") - hit("KeyK") }];
}
function bounds(g) {
  let ps = g.players.filter((q) => !q.bot && !q.rank && q.lives > 0);
  if (!ps.length) ps = [g.players[0]];
  let lo = Math.min(...ps.map((q) => q.z)), hi = Math.max(...ps.map((q) => q.z));
  return { mid: (lo + hi) / 2, gap: hi - lo };
}
let connectionAbort = null;
function nickname() {
  data.name = String($('nick')?.value || data.name || 'Runner').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,12) || 'Runner';
  save();
}
function createMenu() {
  dialog('Create online room','<label>Your nickname<input id=nick maxlength=12></label>'+options()+'<p><label><input style="width:auto" type=checkbox id=fun> Allow party powers</label></p><small>Optional powers work only inside this private game room. Powers rounds give no coins.</small>'+btn('Create room','connect(true)','teal'),'Back','friends()');
  $('nick').value=data.name||'';
}
function joinMenu() {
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
      m.p.forEach((a,i)=>{const p=game.players[i];[p.x,p.z,p.y,p.stun,p.cool,p.dash,p.lives,p.rank,p.fly,p.immune,p.boost,p.gun,p.score,p.shield,p.facing,p.running]=a;});
      if(game.over)result();
    }
  };
}
setInterval(()=>{if(online&&playing)move();},100);

function setWings(r, style) {
  if (r.style === style) return;
  r.style = style;
  if (!r.rig) r.rig = group(r.root);
  r.rig.clear();
  if (!style) return;
  for (let s of [-1, 1]) {
    let g = group(r.rig);
    g.position.set(0.25 * s, 1.1, -0.33);
    for (let j = 0; j < 3; j++) {
      let m = part(g, style === 2 ? cube : sphere, [white, white, "#6bfbff", "#6522b3"][style], s * (0.85 - j * 0.1), 0.42 - j * 0.25, 0, 0.68 - j * 0.095, 0.145, 0.125);
      m.rotation.z = s * (0.61 - j * 0.16);
      if (style === 2) m.scale.set(1.35 - j * 0.22, 0.17, 0.17);
      if (style === 3) {
        let tip = part(g, cone, pink, s * (1.4 - j * 0.13), 0.79 - j * 0.37, 0.02, 0.18, 0.56, 0.17);
        tip.rotation.z = -s * 1.12;
      }
    }
    part(g, sphere, style === 3 ? pink : gold, 0.46 * s, 0.18, 0.12, 0.17);
  }
}
function wingsMenu() {
  dialog("Wing locker", '<small>Pick your look \u2022 Wings are cosmetic</small><div class=grid style="grid-template-columns:1fr 1fr">' + wingNames.map((n, i) => '<div class=card><img src="' + preview(data.color, i) + '">' + btn((i === data.wing ? "\u2713 " : "") + n, "data.wing=" + i + ";refresh();wingsMenu()", data.wing === i ? "gold" : "teal") + "</div>").join("") + "</div>", "Done", "hide()", true);
}
function modes() {
  let items = [0, 1, 2, 5, 6, 7, -1, 3, 4];
  dialog("Choose a match", "<small>Choose a map for solo or shared play</small><div class=grid>" + items.map((i) => btn("<small>" + genre(i) + "</small>" + modesList[i + 1] + "<small>" + (["Take the bridges", "Sticky lanes", "Crosswinds", "Tilting wave", "Roaming spinner", "Launch pads", "Dodge meteors", "First to 15"][i] || "32 \u2192 16 \u2192 8") + "</small>", "pick(" + i + ")", "tile " + (mode === i ? "gold" : i === 7 ? "pink" : sim.arenaMap(i) ? "purple" : i < 0 ? "" : "teal"))).join("") + "</div>", "Close", "hide()", true);
}
function roomView() {
  resultOpen = false;
  let r = room;
  if (!r) return lobby();
  let board = r.users.map((u, i) => ({ ...u, i })).sort((a, b) => b.points - a.points).map((u) => "<span>" + (u.admin ? "\u2605 " : "") + u.name + (u.i === r.id ? " (you)" : "") + " <b>" + u.points + "</b></span>").join("");
  let votes = maps.map((name, i) => {
    let n = r.users.filter((u) => u.vote === i).length;
    return btn(name + (n ? " \u2022 " + n : ""), "vote(" + i + ")", "vote " + (r.users[r.id].vote === i ? "gold" : i === r.map ? "teal" : ""));
  }).join("");
  dialog("Room \u2022 " + r.code, btn("Share room link", "invite()", "teal") + "<small>" + r.users.length + "/8 pilots \u2022 " + (r.fun ? "Powers allowed" : "Fair play") + " \u2022 +3 win / +1 play</small><div class=board>" + board + "</div><p>Next up \u2022 " + maps[r.map] + "</p><small>Vote below \u2022 Host\u2019s vote breaks a tie among leaders</small><div>" + votes + "</div>" + (r.fun ? (r.key ? "<details><summary>Show admin key</summary><small>" + r.key + "</small></details>" : "") + (r.users[r.id].admin ? "" : btn("Admin", "adminMenu(true)", "purple")) : "") + "<p>" + (r.id ? "Waiting for host\u2026" : r.users.length < 2 ? "Share the server address and room code." : btn("Start match", "send({type:&quot;start&quot;})", "teal")) + "</p>", "Leave", "disconnect();lobby()", true);
}
function vote(map) {
  send({ type: "vote", map });
}
function result() {
  if (!playing) return;
  let g = game, p = g.players[idx], cup = !online && !duo && mode < 0, win = (q) => sim.won(g, q);
  let next = cup && win(p) && level < 2, prize = (online ? room.fun : p.admin) ? 0 : (win(p) ? next ? 35 : 60 : 15) + p.score * 2;
  playing = false;
  resultOpen = true;
  $("race").hidden = true;
  track.visible = false;
  stage.visible = true;
  $("home").hidden = false;
  data.xp += 2 * prize;
  data.cash += prize;
  if (win(p) && prize && !next) data.wins++;
  if (prize) {
    data.records ??= {};
    let value = g.hunt ? p.score : g.arena ? p.lives : p.rank || 99;
    if (data.records[g.map] == null || (g.arena ? value > data.records[g.map] : value < data.records[g.map])) data.records[g.map] = value;
  }
  refresh();
  let order = (a, b) => g.hunt ? b.score - a.score : g.arena ? b.lives - a.lives : (a.rank || 99) - (b.rank || 99) || b.z - a.z;
  let rows = g.players.filter((q) => q.name).sort(order).map((q) => "<div class=score><span>" + q.name + "</span><strong>" + (g.hunt ? q.score + " \u2605" : g.arena ? q.lives + " \u2665" : q.rank ? "#" + q.rank : "DNF") + "</strong><span>" + (win(q) ? "\u2713" : "Out") + "</span></div>").join("");
  let title = duo ? "Results" : win(p) ? g.hunt ? "Star champion!" : g.arena ? "Survived!" : next || !cup ? "Qualified!" : "Champion!" : "Knocked out";
  beep(win(p) ? 830 : 120);
  dialog(title, "<small>" + maps[g.map] + (g.hunt ? " \u2022 High score " + Math.max(...g.players.map((q) => q.score)) + " \u2605" : "") + "</small><div>" + rows + "</div><p>" + (prize ? "+" + prize + " coins \u2022 +" + prize * 2 + " XP" : "Powers match \u2022 No rewards") + "</p>" + (online ? "" : btn("Lobby", "lobby()")), online ? "Room" : next ? "Next race" : "Play again", online ? "roomView()" : next ? "level++;startRound()" : duo ? "localStart()" : "solo()");
  if (win(p)) celebrate();
}
function celebrate() {
  for (let i = 0; i < 42; i++) {
    let e = document.createElement("div");
    e.style.cssText = "position:fixed;pointer-events:none;left:" + random() * 100 + "%;top:-2em;background:" + [pink, gold, "#6affff", "#b896ff"][i % 4] + ";width:.34em;height:.65em";
    document.body.append(e);
    e.animate([{ transform: "translateY(0) rotate(0)" }, { transform: "translateY(110vh) rotate(680deg)" }], { duration: 1200 + random() * 1100, delay: random() * 520 }).onfinish = () => e.remove();
  }
}
const drops = [], loops = [], stars3 = [], starPath = new T.Shape();
for (let i = 0; i < 10; i++) {
  let a = i * PI / 5, r = i % 2 ? 0.48 : 1;
  starPath[i ? "lineTo" : "moveTo"](r * sin(a), r * cos(a));
}
starPath.closePath();
const starGeo = new T.ExtrudeGeometry(starPath, { depth: 0.22, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 1 });
function buildExtras() {
  let { map, haz, stars, arena } = game;
  drops.length = loops.length = stars3.length = 0;
  for (let [i, b] of stars.entries()) {
    let g = group(world);
    stars3.push(g);
    part(g, starGeo, "#ffb400", 0, 0, 0, 0.74);
    part(g, starGeo, "#fff079", 0, 0.01, 0.12, 0.54);
    part(g, ringGeo, "#fff5a0", 0, 0, 0, 0.87);
  }
  if (map === 5 && !duo) for (let z = 19; z < 210; z += 32) {
    part(world, ringGeo, "#57ffff", 0, 0, -z, 13);
    part(world, ringGeo, pink, 0, 0, -z - 1, 13.1);
    for (let s of [-1, 1]) for (let j = 0; j < 3; j++) {
      let gate = box("#42f4fc", s * (9 - j * 1.4), 0.085, z - 9, 0.38, 0.04, 2.5);
      gate.rotation.y = s * 0.32;
    }
  }
  if (map >= 6) {
    for (let i = 0; i < 16; i++) {
      let a = i * PI / 8;
      let x = sin(a) * 14, z = cos(a) * 14;
      part(world, cone, map === 6 ? "#c73653" : "#672aa1", x, -0.75, -z, 1.16, 4.5, 1.2);
      part(world, sphere, map === 6 ? "#ffac26" : "#fc63ff", x, 1.4, -z, 0.52);
    }
  }
}
function extraFrames(g, p, a) {
  for (let [i, b] of g.stars.entries()) {
    let star = stars3[i];
    star.visible = a >= b.ready || a < 0;
    star.position.set(b.x, 1.18 + 0.18 * sin(t * 3.7 + i), -b.z);
    star.rotation.y = sin(t * 2 + i) * 0.61;
    star.rotation.x = g.arena || duo ? -1 : 0;
  }
  if (flat) {
    flatHUD(g, p, a);
    flatGame();
    return;
  }
  for (let [i, h] of g.haz.entries()) {
    if (h.kind !== "meteor") continue;
    let phase = sim.obstacle(h, g)[3], group2 = ob[i];
    group2.visible = phase > 0.95 && phase < 3.6 && a >= 0;
    let [ring, warn, rock, tail] = group2.children;
    ring.scale.setScalar(2.65);
    ring.rotation.x = PI / 2;
    warn.scale.set(2.6 * Math.min(1, (phase - 0.9) / 2.1), 0.025, 2.6 * Math.min(1, (phase - 0.9) / 2.1));
    rock.position.y = 1 + Math.max(0, 3 - phase) * 13;
    tail.position.y = rock.position.y + 1.75;
    rock.rotation.z = t * 6;
    tail.visible = phase < 3;
    rock.scale.setScalar(phase >= 3 ? 1.15 + 3 * (phase - 3) : 1.15);
  }
  let progress = g.arena ? Math.max(a, 0) / 35 : p.z / g.length;
  $("fill").style.width = Math.min(100, Math.max(0, progress * 100)) + "%";
  let status = g.hunt ? duo ? g.players.slice(0, countLocal).map((r, i) => "P" + (i + 1) + " " + r.score + " \u2605").join("\u3000") : "\u2605 " + p.score + " / 15" : g.arena ? g.players.filter((q) => q.lives > 0).length + " left" : duo ? g.players.slice(0, countLocal).map((r, i) => "P" + (i + 1) + " " + r.score + " \u2605").join("\u3000") : p.shield ? "SHIELD " + p.shield.toFixed(1) + "s" : "\u2605 " + p.score % 3 + " / 3";
  $("status").textContent = status;
}
const world = group(track), bots = [], ob = [], pool = [], tmp = new T.Vector3();
track.visible = false;
for (let i = 0; i < 32; i++) {
  let r = runner(track, i % 9);
  r.root.scale.setScalar(0.441);
  r.root.rotation.y = PI;
  r.shadow = part(track, disc, "#296dc3", 0, 0.028, 0, 0.36, 0.024, 0.326);
  r.aura = part(r.root, ringGeo, "#f8ff6b", 0, 1.24, 0, 1.5);
  r.trail = part(r.root, cube, "#3cfaff", 0, 0.2, -1.8, 0.31, 0.1, 3.4);
  r.jet = part(r.root, cone, gold, 0, -0.25, 0, 0.37, 1, 0.37);
  r.jet.rotation.z = PI;
  r.wep = part(r.root, disc, "#a233ef", -0.75, 0.96, 0.4, 0.22, 1, 0.22);
  r.wep.rotation.x = PI / 2;
  bots.push(r);
}
function box(c, x, y, z, w, h, l) {
  return part(world, cube, c, x, y, -z, w, h, l);
}
const batches = /* @__PURE__ */ new Map(), raceGeo = /* @__PURE__ */ new Map([[sphere, new T.SphereGeometry(1, 12, 9)], [disc, new T.CylinderGeometry(1, 1, 1, 24)]]);
const bendAmount = { value: 0 };
function curve(z) {
  return bendAmount.value * sin(z * 0.058);
}
function syncTrack() {
  for (let m of batches.values()) m.count = 0;
  function visit(o) {
    if (!o.visible) return;
    if (!duo && !game.arena && o.parent === world) {
      let z = -o.position.z, behind = game.players[idx].z - z;
      if (o.isMesh && (o.position.y > 3.1 || o.geometry === ringGeo || o.position.y > 1 && o.geometry === disc) && behind > -0.5) return;
      if (o.isMesh && o.geometry !== cube && behind > 8) return;
      if (behind > 12 && o.isMesh && o.scale.z < 9) return;
      if (behind < -80 && o.isMesh && o.scale.z < 9) return;
    }
    if (o.isMesh) {
      let b = batches.get(o.geometry);
      if (!b) {
        b = new T.InstancedMesh(raceGeo.get(o.geometry) || o.geometry, new T.MeshStandardMaterial({ roughness: 0.48 }), 3900);
        b.material.onBeforeCompile = (shader) => {
          shader.uniforms.bend = bendAmount;
          let project = T.ShaderChunk.project_vertex.replace("mvPosition = modelViewMatrix * mvPosition;", "mvPosition.x += bend * sin(-mvPosition.z * 0.058); mvPosition = modelViewMatrix * mvPosition;");
          shader.vertexShader = "uniform float bend;\n" + shader.vertexShader.replace("#include <project_vertex>", project);
        };
        b.frustumCulled = false;
        b.count = 0;
        batches.set(o.geometry, b);
        scene.add(b);
      }
      b.setMatrixAt(b.count, o.matrixWorld);
      b.setColorAt(b.count++, o.material.color);
    } else for (let c of o.children) visit(c);
  }
  track.updateMatrixWorld(true);
  for (let child of track.children) visit(child);
  for (let b of batches.values()) {
    b.visible = true;
    b.instanceMatrix.needsUpdate = true;
    b.instanceColor.needsUpdate = true;
  }
}
const palettes = [
  ["#fee397", "#f5ce76", "#279f70"],
  ["#ffa6d6", "#f789bd", "#d33065"],
  ["#ffbd6b", "#ffad56", "#ab4c42"],
  ["#38dcdc", "#22adc3", "#0d8878"],
  ["#7466df", "#a34fb3", "#54349b"],
  ["#252164", "#383185", "#04b6d8"],
  ["#fa8059", "#a24260", "#9f2d38"],
  ["#368acb", "#2471ac", "#043f85"]
];
function landscape(g) {
  const { map, arena, zones } = g;
  const crewCount = arena ? 10 : 14;
  for (let j = 0; j < crewCount; j++) {
    let s = j % 2 ? 1 : -1, theta = j * 2 * PI / crewCount;
    let z = arena ? cos(theta) * 14.5 : 9 + 13 * j, x = arena ? sin(theta) * 14.5 : s * 14.3;
    if (!arena && z > g.length) break;
    let stand = group(world);
    stand.position.set(x, 0, -z);
    stand.rotation.y = arena ? -theta : -s * 1.19;
    let color = palettes[map][2];
    part(stand, disc, color, 0, -0.94, 0, 2.9, 2, 2.9);
    grove(stand, 1.31, 0.12, -0.64, 1.34, j % 2);
    grove(stand, -1.14, 0.07, -0.92, 0.89, true);
    let spectator = runner(stand, 0);
    dress(spectator, { avatar: 1 + j % 3, color: (j * 3 + 1) % 10, wing: 0 });
    spectator.root.position.set(0, 0.11, 0.46);
    spectator.root.scale.setScalar(0.575);
    spectator.arms[j % 2].rotation.z = s * 2.25;
    grove(stand, 0.91, 0.09, 1.53, 0.47, true);
    if (!arena && map === 0) {
      let g2 = group(stand);
      g2.position.set(-0.55, 0, -1.86);
      part(g2, disc, "#964927", 0, 2.2, 0, 0.29, 4.9, 0.25).rotation.z = 0.14;
      for (let k = 0; k < 7; k++) {
        let a = k * PI * 2 / 7;
        part(g2, leafGeo, k % 2 ? "#4dbe3f" : "#0b9166", cos(a) - 0.33, 4.49 + 0.24 * sin(2 * a), sin(a), 1.8, 0.29, 0.58).rotation.set(0, -a, 0.1, "YXZ");
      }
    }
  }
  if (arena) {
    for (let j = 0; j < 36; j++) {
      let a = j * PI / 18, r = 17 + j % 3 * 1.6;
      let floor = part(world, disc, palettes[map][2], sin(a) * r, -1.56, -cos(a) * r, 2.28, 1.2, 2.28);
      if (j % 3 === 0) grove(world, floor.position.x, -1, floor.position.z, 1.62, true);
    }
    part(world, disc, ["#34c9da", "#613ca6", "#743551", "#35a487"][[3, 4, 6, 7].indexOf(map)], 0, -3.4, 0, 46, 2, 46);
    for (let j = 0; j < 12; j++) {
      let a = j * PI / 6;
      let m = box("#fffce0", sin(a) * 10.64, 0.018, cos(a) * 10.64, 0.17, 0.032, 1.14);
      m.rotation.y = -a;
    }
    return;
  }
  if (map === 0) {
    box("#24bdcf", 0, -1.46, g.length / 2, 70, 0.24, g.length + 55);
    for (let j = 0; j < 94; j++) {
      let s = j % 2 ? 1 : -1;
      part(world, leafGeo, j % 3 ? "#96c932" : "#4ba051", s * (11.94 + 0.95 * sin(j * 3)), 0.18, -j * 1.72, 0.48, 0.42, 0.73);
    }
  }
  for (let b of zones) {
    let col = b.kind === "pond" ? "#28bde4" : b.kind === "taffy" ? "#963d9c" : "#f76530";
    box(col, b.x, 0.039, b.z, b.w, 0.04, b.len);
    if (b.kind === "pond") {
      for (let s of [-1, 1]) {
        let x = b.x + s * 4.85;
        for (let j = -4; j <= 4; j++) box(j % 2 ? "#ce793c" : "#ffb668", x, 0.111, b.z + j * 1.3, 4.36, 0.114, 1.23);
        for (let l of [-1, 1]) for (let j of [-5, 5]) part(world, disc, "#8d5127", x + l * 2.08, 0.234, -b.z + j, 0.145, 0.47, 0.145);
      }
      for (let j = -2; j <= 2; j++) part(world, disc, "#8cd042", b.x + sin(j * 3) * 1.15, 0.09, -b.z + 2.1 * j, 0.57, 0.08, 0.57);
    } else if (b.kind === "taffy") {
      for (let j = 0; j < 8; j++) part(world, disc, "#dd5fbc", b.x + sin(j * 4) * b.w * 0.36, 0.083, -b.z + cos(j) * b.len * 0.34, 0.48, 0.04, 0.47);
    } else {
      for (let j = -2; j <= 2; j++) for (let s of [-1, 1]) box(white, b.x + j * 3, 0.085, b.z + s * 0.77, 0.28, 0.04, 2.1).rotation.y = s * b.dir * 0.65;
    }
  }
}
function build() {
  world.clear();
  ob.length = 0;
  pool.length = 0;
  $("labels").replaceChildren();
  let { map, arena, length, players, haz, pads } = game;
  bots.forEach((r, i) => {
    let p = players[i];
    r.shadow.visible = r.root.visible = !!p;
    r.label = null;
    if (!p) return;
    dress(r, p);
    r.wep.visible = p.admin;
    r.root.position.set(p.x, 0, -p.z);
    if (!p.bot) {
      let el = document.createElement("span");
      el.className = "label";
      el.textContent = duo ? "P" + (i + 1) : i === idx ? "YOU" : p.name;
      el.style.background = i === idx ? "#ffcc16" : i === 1 ? "#eb3473" : "#314adc";
      if (i === idx) {
        el.style.color = ink;
        el.style.textShadow = "none";
      }
      $("labels").append(el);
      r.label = el;
    }
  });
  buildExtras();
  landscape(game);
  let [c, accent2, rail] = palettes[map];
  bendAmount.value = arena || duo ? 0 : [5, 3, -6, 0, 0, 4][map];
  if (arena) {
    for (let i = 0; i < 6; i++) part(world, disc, i % 2 ? accent2 : c, 0, -0.54 + i * 9e-3, 0, 11.8 - i * 2, 1, 11.8 - i * 2);
    for (let i = 0; i < 44; i++) {
      let a = i * PI / 22;
      box(i % 2 ? white : gold, sin(a) * 11.6, 0.03, cos(a) * 11.6, 1.65, 0.25, 0.6).rotation.y = -a;
    }
  } else {
    for (let z = -12; z < length + 10; z += 6) {
      box(z % 12 ? c : accent2, 0, -0.5, z, 24, 1, 6);
      for (let s of [-1, 1]) {
        box(map === 5 ? z % 12 ? pink : "#1bfbff" : z % 12 ? white : rail, s * 12, 0.1, z, 0.5, 0.52, 6);
        box(white, s * 6, 8e-3, z, 0.09, 0.012, 2);
        if (z % 24 === 0) {
          box(white, 13 * s, 1.7, z, 0.14, 4, 0.14);
          box(s > 0 ? pink : gold, 13.9 * s, 3, z, 1.8, 1, 0.12);
          if (map === 0) {
            box("#aa603b", s * 15, 1.4, z, 0.55, 4, 0.55);
            for (let q = 0; q < 5; q++) {
              let a = q * PI * 0.4;
              let leaf = part(world, sphere, q % 2 ? "#16cb73" : "#80ec25", s * 15 + cos(a) * 1.35, 3.3, -z + sin(a) * 1.35, 2, 0.42, 0.79);
              leaf.rotation.y = -a;
            }
          } else if (map === 1) {
            box(white, s * 15, 1.5, z, 0.26, 4, 0.26);
            part(world, disc, pink, s * 15, 3.8, -z, 2, 0.7, 2).rotation.x = PI / 2;
            part(world, disc, gold, s * 15, 3.8, 0.4 - z, 1.15, 0.1, 1.15).rotation.x = PI / 2;
          } else for (let j = 0; j < 3; j++) box(j % 2 ? pink : blue, s * (15 + j), 1, z + j * 4, 2, 4 + j * 3, 3);
        }
      }
    }
    if (!duo) for (let z = 22; z < length - 15; z += 42) {
      for (let sign of [-1, 1]) {
        let wood = map === 0 ? "#894426" : rail;
        part(world, disc, wood, sign * 11.55, 3, -z, 0.19, 6, 0.19);
        part(world, sphere, gold, sign * 11.55, 6.12, -z, 0.33);
      }
      for (let j = -9; j <= 9; j++) {
        let high = 5.05 + 0.011 * j * j;
        box("#604533", j * 1.23, high, z, 1.3, 0.059, 0.08).rotation.z = 0.018 * j;
        let pennant = part(world, cone, [gold, white, pink, "#19c9aa"][(j + 9) % 4], j * 1.23, high - 0.42, -z, 0.54, 0.96, 0.1);
        pennant.rotation.z = PI;
      }
    }
    for (let pad of pads) {
      box(pad.launch ? "#18eaff" : "#00c275", pad.x, 0.035, pad.z, pad.launch ? 6 : 3.6, 0.06, 3);
      for (let s of [-1, 1]) for (let j of [-0.68, 0.54]) box("#ebff85", pad.x + s * 0.6, 0.08, pad.z + j, 1.6, 0.04, 0.34).rotation.y = -s * 0.53;
    }
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) box((i + j) % 2 ? white : ink, i - 11.5, 0.02, length + j, 1, 0.03, 1);
    for (let s of [-1, 1]) box(pink, 11.6 * s, 3, length, 0.78, 6, 0.78);
    box(gold, 0, 6, length, 24, 1.2, 1);
    for (let i = 0; i < 24; i++) box(i % 2 ? white : ink, i - 11.5, 6, length - 0.52, 1, 0.72, 0.08);
  }
  for (let h of haz) {
    let g = group(world);
    ob.push(g);
    if (h.kind === "meteor") {
      part(g, ringGeo, "#fff3a3", 0, 0.12, 0, 2.65);
      part(g, disc, "#fc3030", 0, 0.064, 0, 2, 0.02, 2);
      part(g, sphere, "#fe7925", 0, 0, 0, 1.2);
      part(g, cone, gold, 0, 0, 0, 1, 3);
    } else if (h.kind === "gap") {
      part(g, cube, "#eb1172", 0, 0.055, 0, 24, 0.09, 4.5);
      for (let j of [-2, 2]) part(g, cube, "#ffb9e4", 0, 0.11, j, 24, 0.06, 0.23);
      for (let j = -11; j < 12; j += 2) part(g, cube, "#ff5ac0", j, 0.12, 0, 0.56, 0.04, 3.6).rotation.y = 0.4;
    } else if (h.kind === "ball") {
      part(g, sphere, pink, 0, 1.47, 0, 1.65);
      part(g, sphere, white, 0, 1.47, 0, 1.69, 0.56, 1.69);
    } else {
      let bar = h.kind === "bar";
      part(g, cube, h.kind === "block" ? blue : h.kind === "wave" ? "#ff5b15" : pink, 0, h.h / 2, 0, h.w, h.h, 0.75);
      for (let x = 1 - h.w / 2; x < h.w / 2; x += 2) part(g, cube, white, x, h.h / 2, 0, 0.45, h.h + 0.04, 0.79).rotation.z = 0.21;
      if (bar) {
        part(g, disc, gold, 0, 0.56, 0, 0.66, 1.1, 0.66);
        part(g, sphere, pink, 0, 1.06, 0, 0.65, 0.5, 0.65);
      }
    }
  }
  for (let i = 0; i < 10; i++) pool.push([part(world, sphere, "#ff37eb", 0, 0, 0, 1), part(world, cube, "#fdff36", 0, 0, 0, 1)]);
}
function solo() {
  online = false;
  duo = false;
  idx = 0;
  level = 0;
  startRound();
}
function startRound() {
  let m = mode < 0 ? level : mode, n = mode < 0 ? [32, 16, 8][level] : m === 7 ? 8 : sim.arenaMap(m) ? 16 : 32;
  begin(sim.create(m, [{ avatar: data.avatar, color: data.color, ears: data.ears, wing: data.wing, name: "You", admin: soloAdmin }], n, mode < 0 && n === 8 ? 1 : n / 2));
}
function begin(g) {
  game = g;
  hide();
  resultOpen = false;
  playing = true;
  paused = false;
  keys = {};
  stage.visible = false;
  track.visible = false;
  $("home").hidden = true;
  $("race").hidden = false;
  $("exit").innerText = online ? "Exit" : "II";
  $("power").hidden = !g.players[idx].admin;
  $("stick").hidden = duo;
  releaseStick();
  $("actions").hidden = $("dirs").hidden = duo;
  $("tip").innerText = duo ? "P1 WASD \xB7 Space\u3000P2 Arrows \xB7 Enter" + (countLocal === 3 ? "\u3000P3 IJKL \xB7 U" : "") : matchMedia("(pointer:coarse)").matches ? "Drag the stick to move" : "WASD or arrows to move\u3000\xB7\u3000Space jump\u3000\xB7\u3000Shift dive";
  if (!flat) build();
  beep(420);
  if (!duo && g.map >= 5 && matchMedia("(pointer:coarse)").matches) $("tip").textContent = ["Jump pink gaps \u2022 Cyan pads launch you", "Dodge red circles \u2022 Jump the bar", "Collect 15 stars \u2022 Jump the bar"][g.map - 5];
}
function lobby() {
  resultOpen = false;
  playing = false;
  paused = false;
  duo = false;
  track.visible = false;
  stage.visible = true;
  sky.position.z = 0;
  $("race").hidden = true;
  $("home").hidden = false;
  hide();
}
function pauseRun() {
  if (!playing || paused) return;
  keys = {};
  move();
  if (online) return dialog("Leave the match?", "<p>The game keeps running.</p>" + btn("Leave room", "disconnect();lobby()", "pink"), "Stay", "hide()");
  paused = true;
  dialog("Paused", btn("Leave match", "lobby()", "pink"), "Resume", "paused=false;hide()");
}
function move() {
  if (online && playing) send({ type: "move", ...inputs()[0] });
}
function act(k, i = 0) {
  if (!playing || paused || !$("veil").hidden) return;
  if (online) send({ type: "act", key: k });
  else sim.action(game, i, k);
  if (game.elapsed >= 0) beep(k === "jump" ? 520 : k === "dive" ? 285 : 160);
}
const bindings = { Space: "jump", ShiftLeft: "dive", ShiftRight: "dive", Enter: "jump", KeyF: "fly", KeyQ: "blast", KeyE: "pulse" };
onkeydown = (e) => {
  if (!playing || e.repeat) return;
  if (e.code === "Escape") {
    pauseRun();
    return;
  }
  if (!$("veil").hidden) return;
  e.preventDefault();
  keys[e.code] = 1;
  move();
  if (duo && countLocal === 3 && ["KeyU", "KeyO"].includes(e.code)) act(e.code === "KeyU" ? "jump" : "dive", 2);
  if (bindings[e.code]) act(bindings[e.code], duo && ["ShiftRight", "Enter"].includes(e.code) ? 1 : 0);
};
onkeyup = (e) => {
  keys[e.code] = 0;
  move();
};
for (let k of ["left", "right", "up", "down", "jump", "dive", "fly", "blast", "pulse"]) {
  let b = $(k);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[k] = 1;
    move();
    if (!["left", "right", "up", "down"].includes(k)) act(k);
  };
  b.onlostpointercapture = () => {
    keys[k] = 0;
    move();
  };
}
onblur = () => {
  keys = {};
  releaseStick();
  move();
  if (!online) pauseRun();
};
function resize() {
  if (flat) {
    if (!sheet.isConnected) useCanvas();
    else fitCanvas();
    return;
  }
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, data.quality));
  renderer.setSize(innerWidth, innerHeight);
}
onresize = resize;
resize();
function showRace(dt) {
  let g = game, p = g.players[idx], arena = g.arena, a = g.elapsed;
  let hud = maps[g.map] + "\u3000" + (g.hunt ? Math.ceil(35 - Math.max(0, a)) + "s \u2022 Best " + Math.max(...g.players.map((q) => q.score)) + " \u2605" : arena ? Math.ceil(35 - Math.max(0, a)) + "s\u3000" + (duo ? g.players.slice(0, countLocal).map((r, i) => "P" + (i + 1) + " " + r.lives + " \u2665").join("\u3000") : "\u2665 " + p.lives + "/3") : g.finished + "/" + g.limit + " qualified" + (duo ? "" : " \u2022 " + Math.max(0, Math.ceil(g.length - p.z)) + " m"));
  if ($("hud").textContent !== hud) $("hud").innerText = hud;
  $("count").innerText = a < 0 ? (g.hunt ? "First to 15" : arena ? "Survive!" : "Top " + g.limit + " qualify") + " \u2022 " + Math.ceil(-a) : a < 0.65 ? "GO!" : !duo && (p.rank || !p.lives) ? p.rank ? "#" + p.rank + " \u2022 Finished" : "Out" : "";
  $("dive").style.opacity = p.cool > 0 ? 0.55 : 1;
  if (p.admin) {
    $("fly").innerText = p.fly ? "F Land" : "F Fly";
    $("blast").style.opacity = $("pulse").style.opacity = p.gun ? 0.55 : 1;
  }
  if (flat) {
    flatHUD(g, p, a);
    flatGame();
    return;
  }
  for (let [i, h] of g.haz.entries()) {
    let [x, z, angle] = sim.obstacle(h, g), o = ob[i];
    o.position.set(x, 0, -z);
    o.rotation.y = angle;
    o.visible = arena || duo || z > p.z - (h.kind === "bar" ? 4.5 : h.kind === "ball" || h.kind === "block" ? 0.28 : 1.25);
  }
  extraFrames(g, p, a);
  pool.forEach(([orb, beam], i) => {
    let f = g.fx[i];
    orb.visible = !!f?.pulse;
    beam.visible = !!f && !f.pulse;
    if (!f) return;
    if (f.pulse) {
      orb.position.set(f.x, 0.5, -f.z);
      let r = 8 * (1 - f.time / 0.44);
      orb.scale.set(r, 0.24, r);
    } else {
      beam.position.set((f.x + f.X) / 2, 1 + (f.y + f.Y) / 2, -(f.z + f.Z) / 2);
      beam.lookAt(f.X, 1 + f.Y, -f.Z);
      beam.scale.set(0.17, 0.17, Math.hypot(f.X - f.x, f.Z - f.z, f.Y - f.y));
    }
  });
  g.players.forEach((q, i) => {
    let r = bots[i];
    r.root.visible = r.shadow.visible = q.lives > 0 && (arena || duo || q.z > p.z - 6);
    let v = r.root.position;
    v.lerp(tmp.set(q.x, q.y, -q.z), online ? 1 - Math.exp(-dt * 24) : 1);
    r.shadow.position.set(v.x, 0.036, v.z);
    r.jet.visible = q.fly;
    r.aura.visible = q.shield > 0;
    r.aura.rotation.y = 3 * t;
    r.trail.visible = q.boost > 0 || q.dash > 0;
    r.body.rotation.x = q.stun ? q.stun * 14 : q.dash ? 1.24 : 0;
    let run = q.running && a > 0 && !q.rank ? 1 : 0, step = sin(t * 17 + i) * run;
    r.root.rotation.y += Math.atan2(sin(q.facing - r.root.rotation.y), cos(q.facing - r.root.rotation.y)) * Math.min(1, dt * 16);
    r.body.rotation.z = 0.154 * step;
    r.head.rotation.z = -0.08 - 0.15 * step;
    r.body.position.y = 0.11 * abs(step);
    r.legs.forEach((m, j) => m.rotation.x = (j ? 1 : -1) * step * 1.04);
    r.arms.forEach((m, j) => {
      m.rotation.x = 1.1 * step * (j ? 1 : -1);
      m.rotation.z = (j ? 1 : -1) * (q.y > 0 ? 1.83 : 0.48 + 0.21 * step);
    });
  });
  sky.position.z = arena ? 0 : -p.z;
  if (arena) {
    let dist = 30 / Math.min(1, cam.aspect);
    cam.position.set(0, dist * 0.87, dist * 0.5);
    cam.lookAt(0, 0, 0);
  } else if (duo) {
    let { mid, gap } = bounds(g), z = -mid, d = Math.max(30 / cam.aspect, 18 + gap * 1.35);
    cam.position.set(0, d * 0.88, z + d * 0.5);
    cam.lookAt(0, 0, z);
  } else {
    let v = bots[idx].root.position, x = v.x * 0.92;
    cam.position.set(x + curve(-v.z - 6), 5.75 + v.y * 0.65, v.z + 7.9);
    cam.lookAt(x + curve(-v.z + 3), 1 + v.y * 0.55, v.z - 4);
  }
  cam.updateMatrixWorld();
  g.players.forEach((q, i) => {
    let r = bots[i], el = r.label;
    if (!el) return;
    tmp.copy(r.root.position);
    tmp.x += curve(-tmp.z);
    tmp.y += 1.86;
    tmp.project(cam);
    el.hidden = !r.root.visible || !q.lives || tmp.z > 1 || Math.abs(tmp.x) > 0.98;
    el.textContent = (duo ? "P" + (i + 1) : i === idx ? "YOU" : q.name) + (q.boost ? " \u26A1" : q.fly ? " \u2191" : "");
    el.style.left = (tmp.x + 1) * 50 + "%";
    el.style.top = (1 - tmp.y) * 50 + "%";
  });
}
let previous = performance.now();
function frame(now) {
  $("startup")?.remove();
  let dt = Math.min(0.12, (now - previous) / 1e3);
  previous = now;
  t += dt;
  if (playing) {
    if (!paused && !online) {
      let inp = inputs(), n = Math.ceil(dt * 60);
      for (let i = 0; i < n; i++) sim.step(game, inp, dt / n);
      if (game.over) result();
    }
    if (playing) {
      showRace(dt);
      if (!flat) syncTrack();
    }
  } else {
    if (flat) {
      flatLobby();
      requestAnimationFrame(frame);
      return;
    }
    let portrait = cam.aspect <= 1;
    cam.position.set(0, 2.88, portrait ? Math.max(9, 4.2 / cam.aspect) : 7.42);
    cam.lookAt(0, portrait ? 0.68 : 1.36, 0);
    hero.head.rotation.z = -0.09 + 0.105 * sin(t * 1.82);
    hero.body.rotation.y = 0.32 * sin(t * 0.86) - 0.12;
    hero.body.position.y = 0.059 + 0.042 * sin(t * 3);
    hero.arms.forEach((m, i) => m.rotation.x = 0.24 * cos(t * 3 + i * 3));
    sky.position.z = 0;
  }
  if (flat) {
    requestAnimationFrame(frame);
    return;
  }
  if (!playing) for (let b of batches.values()) b.visible = false;
  sky.visible = !playing;
  scene.fog.near = playing && (game.arena || duo) ? 450 : 32;
  scene.fog.far = scene.fog.near + 60;
  sky.position.x = 0.55 * sin(t * 0.4);
  try {
    renderer.render(scene, cam);
  } catch (e) {
    switchFlat();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function invite() {
  if(!room)return;
  const url=new URL(location.href);url.hash='join='+room.code;
  const qr=qrcode(0,'M');qr.addData(url.href);qr.make();
  dialog('Join '+room.code,'<div id=inviteQr>'+qr.createImgTag(6,24,'Room invite')+'</div><small>Share this link with friends · '+room.users.length+' joined</small><input id=link readonly aria-label="Room link" style="user-select:text" onclick="this.select()">'+btn('Copy link','copyInvite(this)','teal'),'Room','roomView()');
  $('link').value=url.href;
}
async function copyInvite(el) {
  let input = $("link");
  input.select();
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(input.value);
    else if (!document.execCommand("copy")) throw Error();
    el.textContent = "Copied!";
  } catch {
    el.textContent = "Select & copy above";
  }
}
function openInvite() {
  let match = location.hash.match(/^#join=([A-Z2-9]{5})$/);
  if (!match || playing || socket) return;
  dialog("Join " + match[1], '<small>Enter a nickname for this room</small><input id=nick maxlength=12 placeholder="Nickname"><input hidden id=code value="' + match[1] + '">' + btn("Join room", "nickname();connect(false)", "teal"), "Cancel", "hide()");
  $("nick").value = data.name || "";
  $("nick").onkeydown = (e) => {
    if (e.key === "Enter") {
      nickname();
      connect(false);
    }
  };
}

addEventListener("hashchange",openInvite);openInvite();
