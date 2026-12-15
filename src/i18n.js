// UI text only: never translate project values, stitch notation, or key bindings.
const STORAGE_KEY = 'hosttik.crochet-v2.locale.v1';
const MESSAGES = Object.freeze({
  'Edit one row': 'Правка ряда',
  'Edit the active row sequence': 'Изменить обозначения активного ряда',
  'Edit stitch groups without typing': 'Изменить группы петель без клавиатуры',
  '3 sc, 2 dc': '3 СБН, 2 ССН',
  'Groups': 'Группы',
  'Copy symbols to the end without notes or the central ring': 'Скопировать знаки в конец без заметок и центрального кольца',
  'Use last fill': 'Последнее заполнение',
  '+ Copy': '+ Копия',
  'Add this sequence to the end instead': 'Добавить как новый ряд в конце, не меняя исходный',
  '+ New': '+ Новый',
  'Select a stitch group': 'Выберите группу петель',
  'Stitch type in group': 'Вид петли в группе',
  'Decrease group by one': 'Уменьшить группу на один знак',
  'Increase group by one': 'Увеличить группу на один знак',
  'Group size': 'Размер группы',
  'Insert a group after this one': 'Вставить группу после выбранной',
  '+ Group': '+ Группа',
  'Remove this group': 'Удалить эту группу',
  'Discard row draft (Esc)': 'Отменить правку ряда (Esc)',
  'Apply': 'Применить',
  'Apply & arrange': 'Перестроить',
  'Close': 'Закрыть',
  'Draft · only in this tab, not saved or exported.': 'Черновик только в этой вкладке. В файл и автосохранение не попадёт.',
  'Draft': 'Черновик',
  'Row changed. Its draft was discarded.': 'Ряд изменился. Его черновик сброшен.',
  'Brush color': 'Цвет кисти',
  'Selection color': 'Цвет выделения',
  'Mixed colors': 'Разные цвета',
  'This repeat would cross another round. Choose fewer repeats or use an outer round.': 'Повтор пересечёт другой круг. Уменьшите число повторов или выберите внешний круг.',
  'No free space to paste nearby. Move the symbols or select a smaller group.': 'Рядом нет места для вставки. Передвиньте знаки или выберите меньшую группу.',
  'This repeat would overlap other symbols. Make space at the end of the row.': 'Повтор наложится на другие знаки. Освободите место в конце ряда.',
  'Pick a group, then change its stitch or count.': 'Выберите группу и измените вид или количество петель.',
  'Enter a count of 1–1500.': 'Укажите число от 1 до 1500.',
  'No stitch changes.': 'Состав ряда не изменился.',
  'Keep the central ring in place.': 'Оставьте центральное кольцо на прежнем месте.',
  'Too many symbols for this chart.': 'На схеме может быть не более 1500 знаков.',
  '{before} → {after} symbols': 'знаков: {before} → {after}',
  'Relayout this row only; keep colours by position where possible.': 'Перестроится только этот ряд. Цвета сохранятся по возможности.',
  'Keep positions and colours.': 'Позиции и цвета сохранятся.',
  'Row changed. Review it before editing again.': 'Ряд изменился. Проверьте его перед правкой.',
  'Added {name} at the end': 'В конец добавлен «{name}»',
  'Updated {name}': 'Изменён «{name}»',
  'Check the existing note.': 'Проверьте заметку к ряду.',
  'Use Build to add more than one line.': 'Чтобы добавить несколько строк, выберите «Заполнить».',
  'This layout would overlap another row. Use fewer symbols or add a new row instead.': 'Не хватает места между рядами. Уменьшите число знаков или добавьте новый ряд.',
  'Notes do not update automatically.': 'Заметки не меняются вместе со схемой.',
  'Line numbers are labels only. They do not select existing rows.': 'Номера в тексте не выбирают существующие ряды.',
  'First: {name}': 'Сначала: {name}',
  'Remaining rows at end': 'Остальные в конец',
  'At the end: {name}': 'В конец: {name}',
  'New chart': 'Новая схема',
  'Brush': 'Кисть',
  'Paint stitches (B)': 'Рисовать кистью (B)',
  'Build rows': 'Заполнить ряды',
  'Fill rows or rounds with stitches': 'Заполнить ряды или круги обозначениями',
  'Build': 'Заполнить',
  'Drag to paint a trail of stitches.': 'Проведите кистью, чтобы добавить несколько обозначений.',
  'Pick a layout and start with as much or as little as you like.': 'Выберите тип схемы и сколько петель добавить для начала.',
  'Close new chart': 'Закрыть создание схемы',
  'Chart layouts': 'Типы схем',
  'Work back and forth': 'Вязать поворотными рядами',
  'Work from the center': 'Вязать от центра',
  'Freeform': 'Свободная схема',
  'Start with a blank chart': 'Начать с пустой схемы',
  'Edit an example motif': 'Изменить готовый мотив',
  'Starting symbols': 'Знаков в первом круге',
  'Symbols per row': 'Знаков в ряду',
  'Symbols per round': 'Знаков в круге',
  'Stitch': 'Петля',
  'Add a foundation chain': 'Добавить начальную цепочку',
  'Cancel': 'Отмена',
  'Create chart': 'Создать схему',
  'Build rows or rounds': 'Заполнить ряды или круги',
  'Lay out stitches without placing each one by hand.': 'Добавляйте сразу несколько петель, не расставляя их по одной.',
  'Close builder': 'Закрыть заполнение',
  'How to add stitches': 'Способ добавления петель',
  'One stitch type': 'Один тип петель',
  'Sequences': 'Текстом',
  'Quantity': 'Количество',
  'One sequence per row or round': 'Одна последовательность на ряд или круг',
  'For a repeat, try [sc, ch] x 4.': 'Для повтора попробуйте [sc, ch] x 4.',
  'Where to add': 'Куда добавить',
  'Add new rows or rounds': 'Создать новые ряды или круги',
  'Append to the active row or round': 'Продолжить активный ряд или круг',
  'Replace selected symbols': 'Заменить выделенные обозначения',
  'Add stitches': 'Добавить петли',
  '{count} symbols across {rows} rows': 'Знаков: {count} · рядов: {rows}',
  'Add a row or round': 'Добавить ряд или круг',
  'Brush stroke: {count} symbols': 'Кистью добавлено знаков: {count}',
  'Visual fill': 'Заполнение',
  'Several rows from text': 'Несколько рядов из текста',
  'Add to chart': 'Добавить в схему',
  'Draw on the canvas or use Build to add a row in one go.': 'Рисуйте на схеме или нажмите «Заполнить», чтобы добавить сразу целый ряд.',
  'Brush: drag to place several stitches. Release to undo the whole stroke at once.': 'Проведите кистью по схеме, чтобы добавить несколько петель. Когда отпустите, их можно будет отменить одним действием.',
  'No symbols yet': 'Пока нет обозначений',
  'Loopwork · Crochet Scheme Editor': 'Loopwork · Редактор схем вязания крючком',
  'Draw crochet charts with stitch symbols, repeat a motif, follow a row at a time and export your pattern. Your projects stay in this browser.': 'Рисуйте схемы вязания крючком, повторяйте мотивы, читайте схему по рядам и экспортируйте её. Проекты хранятся в этом браузере.',
  'Projects': 'Проекты',
  'Projects on this device': 'Проекты на этом устройстве',
  'Chart name': 'Название схемы',
  'Untitled chart': 'Схема без названия',
  'History': 'История изменений',
  'Undo': 'Отменить',
  'Undo (Ctrl/⌘ Z)': 'Отменить (Ctrl/⌘ Z)',
  'Redo': 'Повторить',
  'Redo (Ctrl/⌘ Shift Z)': 'Повторить (Ctrl/⌘ Shift Z)',
  'Read mode': 'Чтение',
  'Follow the chart one row at a time': 'Читать схему по одному ряду',
  'Done': 'Готово',
  'Done: exit read mode': 'Готово: выйти из режима чтения',
  'Export': 'Экспорт',
  'Export chart or save an editable copy': 'Экспортировать схему или сохранить редактируемую копию',
  'Close projects': 'Закрыть проекты',
  'Open a chart in this browser': 'Открыть схему из этого браузера',
  'Duplicate': 'Копия',
  'Delete': 'Удалить',
  'Start a new chart': 'Создать новую схему',
  'Blank chart': 'Пустая схема',
  'Row swatch': 'Образец рядами',
  'Granny square': 'Бабушкин квадрат',
  'Create': 'Создать',
  'Import project file': 'Импортировать проект',
  'Charts are saved in this browser only. Export a project file to keep a backup or edit on another device.': 'Схемы хранятся только в этом браузере. Экспортируйте файл проекта для резервной копии или работы на другом устройстве.',
  'Export chart': 'Экспорт схемы',
  'Vector chart': 'Векторная схема',
  'Sharp at any size': 'Чёткая в любом размере',
  'Image': 'Изображение',
  'For sharing and posting': 'Для отправки и публикации',
  'Print or save as PDF': 'Печать или сохранение в PDF',
  'Chart with legend and notes': 'Схема с обозначениями и заметками',
  'Editable project': 'Редактируемый проект',
  'Open again in Loopwork': 'Снова открыть в Loopwork',
  'Stitch library': 'Библиотека обозначений',
  'Stitches': 'Обозначения',
  'US crochet terminology': 'Обозначения в американской системе',
  'Choose a stitch to draw or replace selected symbols': 'Выберите обозначение, чтобы добавить его или заменить выделенные',
  'Yarn color': 'Цвет пряжи',
  'Chart key': 'Условные обозначения',
  'Symbols in this chart': 'Обозначения в этой схеме',
  'Choose a stitch, then tap the chart.': 'Выберите обозначение, затем нажмите на схему.',
  'Chart editor': 'Редактор схемы',
  'Drawing tools': 'Инструменты рисования',
  'Select': 'Выбор',
  'Select and move (V)': 'Выбрать и переместить (V)',
  'Draw': 'Рисовать',
  'Draw stitches (B)': 'Добавлять обозначения (B)',
  'Pan': 'Обзор',
  'Pan the chart (H)': 'Перемещать схему (H)',
  'Step through the chart': 'Переход между рядами схемы',
  'Prev': 'Назад',
  'Previous row': 'Предыдущий ряд',
  'Previous row (Left arrow)': 'Предыдущий ряд (стрелка влево)',
  'Next': 'Далее',
  'Next row': 'Следующий ряд',
  'Next row (Right arrow)': 'Следующий ряд (стрелка вправо)',
  'View options': 'Настройки вида',
  'Show grid': 'Показывать сетку',
  'Grid': 'Сетка',
  'Grid style': 'Вид сетки',
  'Dots': 'Точки',
  'Squares': 'Клетки',
  'Radial': 'Круговая',
  'Grid hidden': 'Сетка скрыта',
  '12 sectors around the magic ring or chart origin': '12 секторов вокруг кольца амигуруми или начала координат схемы',
  'Background only. Snap is separate: 10 units horizontally and vertically.': 'Меняется только фон. Привязка включается отдельно: шаг 10 по горизонтали и вертикали.',
  'Show guides': 'Показывать направляющие',
  'Guides': 'Линии',
  'Snap to a 10-unit square grid': 'Привязка к квадратной сетке с шагом 10',
  'Snap': 'Привязка',
  'Crochet chart. Choose a stitch, then click or tap to draw.': 'Схема вязания. Выберите обозначение и нажмите на схему, чтобы добавить его.',
  'Selected symbols': 'Выделенные обозначения',
  'Rotate left 15 degrees': 'Повернуть влево на 15 градусов',
  'Rotate left 15°': 'Повернуть влево на 15°',
  'Rotate right 15 degrees': 'Повернуть вправо на 15 градусов',
  'Rotate right 15°': 'Повернуть вправо на 15°',
  'Drag from an empty space to select a group.': 'Чтобы выделить группу, тяните рамку с пустого места.',
  'Whole row': 'Весь ряд',
  'Whole round': 'Весь круг',
  'Select the active row or round (Ctrl/⌘ A on the chart)': 'Выделить активный ряд или круг (Ctrl/⌘ A на схеме)',
  'Select the active row on the chart': 'Выделить активный ряд на схеме',
  'Mirror group': 'Зеркало группы',
  'Mirror group horizontally': 'Зеркало группы по горизонтали',
  'Mirror the whole selection left to right. Written instructions stay in the same order.': 'Отразить всю группу слева направо. Порядок в записи ряда не изменится.',
  'Flip symbol': 'Отразить знак',
  'Flip symbol in place': 'Отразить знак на месте',
  'Symbols only': 'Только знаки',
  'Symbols only: flip each in place': 'Только знаки: отразить каждый на месте',
  'Flip each symbol in place, except front and back posts.': 'Отразить каждый знак на месте, кроме рельефных столбиков.',
  'Mirrored group. Written order unchanged.': 'Группа отражена. Порядок в записи не изменился.',
  'The mirrored group is identical.': 'После отражения группа выглядит так же.',
  'Mirroring would cover another symbol. Move it or include it in the selection.': 'Отражение закроет другой знак. Подвиньте его или добавьте в выделение.',
  'Duplicate selected symbols': 'Скопировать выделенные обозначения',
  'Duplicate selection': 'Создать копию выделенного',
  'Delete selected symbols': 'Удалить выделенные обозначения',
  'Delete selection': 'Удалить выделенное',
  'Clear selection': 'Снять выделение',
  'Deselect (Esc)': 'Снять выделение (Esc)',
  'Chart zoom': 'Масштаб схемы',
  'Zoom out': 'Уменьшить масштаб',
  'Zoom in': 'Увеличить масштаб',
  'Fit chart to view': 'Показать схему целиком',
  'Rows and pattern': 'Ряды и узор',
  'Chart': 'Схема',
  'Highlight the active row': 'Подсвечивать активный ряд',
  'Chart layout': 'Тип схемы',
  'Changing layout rearranges every row': 'При смене типа все ряды будут перестроены',
  'Rows': 'Ряды',
  'Rounds': 'Круги',
  'Row': 'Ряд',
  'Round': 'Круг',
  'Choose a row or round': 'Выбрать ряд или круг',
  'Add': 'Добавить',
  'Duplicate row': 'Копия ряда',
  'Duplicate row or round': 'Создать копию ряда или круга',
  'Arrange row': 'Выровнять ряд',
  'Arrange the active row or round': 'Выровнять активный ряд или круг',
  'Remove row': 'Удалить ряд',
  'Remove row or round': 'Удалить ряд или круг',
  'Active row': 'Активный ряд',
  'Name': 'Название',
  'Direction': 'Направление',
  'Right to left': 'Справа налево',
  'Left to right': 'Слева направо',
  'Clockwise': 'По часовой стрелке',
  'Counterclockwise': 'Против часовой стрелки',
  'Notes': 'Заметки',
  'Add a note for this row…': 'Добавьте заметку к ряду…',
  'Pattern tools': 'Инструменты узора',
  'Stitch sequence': 'Последовательность петель',
  'Insert': 'Вставить',
  'Try [dc, ch] x 3. Inserting rearranges this row.': 'Попробуйте [dc, ch] x 3. При вставке этот ряд перестроится.',
  'Try [dc, ch] x 3. Appending leaves existing symbols in place.': 'Попробуйте [dc, ch] x 3. Добавление не сдвигает существующие обозначения.',
  'Total repeats': 'Всего повторов',
  'Repeat': 'Повтор',
  'Includes the original. Repeats your selection or the whole active row.': 'Включая оригинал. Повторяет выделенный фрагмент или весь активный ряд.',
  'Opening chart…': 'Открываем схему…',
  'Keyboard shortcuts': 'Горячие клавиши',
  'Shortcuts': 'Клавиши',
  'Close shortcuts': 'Закрыть горячие клавиши',
  'Select, draw, pan': 'Выбор, рисование, обзор',
  'Add to selection': 'Добавить к выделению',
  '+ click': '+ щелчок',
  '+ arrow': '+ стрелка',
  'Replace a stitch in Draw': 'Заменить обозначение при рисовании',
  'Deselect and exit Draw': 'Снять выделение и выйти из рисования',
  'Move selected stitches': 'Переместить выделенные обозначения',
  'Move by ten units': 'Переместить на десять единиц',
  'Delete selected stitches': 'Удалить выделенные обозначения',
  'Copy, paste': 'Копировать, вставить',
  'Save an editable file': 'Сохранить редактируемый файл',
  'Step in Read mode': 'Листать ряды в режиме чтения',
  'On Mac, use': 'На Mac нажимайте',
  'instead of': 'вместо',
  'Print preview': 'Предпросмотр печати',

  // Dynamic strings consumed explicitly by app.js; placeholders are supplied by callers.
  'Saved on this device': 'Сохранено на этом устройстве',
  'Local storage could not be opened.': 'Не удалось открыть хранилище браузера.',
  'Saved text changes': 'Текст сохранён',
  'Not saved: {reason}': 'Не сохранено: {reason}',
  'Not saved: {reason} Download a project file to keep your work.': 'Не сохранено: {reason} Скачайте файл проекта, чтобы не потерять работу.',
  'Local save unavailable: {reason} Download JSON to keep your work.': 'Сохранение в браузере недоступно: {reason} Скачайте JSON, чтобы не потерять работу.',
  'Undid last change': 'Последнее изменение отменено',
  'Redid last change': 'Последнее изменение восстановлено',
  'Read mode: focus a row or round. Use Prev / Next to advance.': 'Чтение: выберите ряд или круг. Переходите между ними кнопками «Назад» и «Далее».',
  'Click or tap to place a stitch. Escape returns to Select.': 'Нажмите в нужном месте, чтобы добавить обозначение. Esc возвращает к выбору.',
  'Drag to move around the chart.': 'Перетащите схему, чтобы осмотреть её.',
  'Drag a stitch to move it. Shift+click or drag an empty area to select multiple stitches.': 'Перетащите обозначение, чтобы переместить его. Для выбора нескольких используйте Shift и щелчок или протяните рамку с пустого места.',
  'Colour updated': 'Цвет обновлён',
  'No selection': 'Ничего не выделено',
  '{count} selected': 'Выделено: {count}',
  '{count} symbols': {one: '{count} знак', few: '{count} знака', many: '{count} знаков', other: '{count} знака'},
  '{count} symbols · {inputs} bases / {outputs} worked (estimate)': 'Знаков: {count} · оснований: {inputs} / провязано: {outputs} (оценка)',
  '{count} base uses': 'Использовано оснований: {count}',
  'This row has no symbols yet.': 'В этом ряду пока нет обозначений.',
  'Opened {title}': 'Открыта схема «{title}»',
  'This browser library already has 30 charts. Export a backup and remove a chart before adding another.': 'В браузере уже 30 схем. Сделайте резервную копию и удалите одну схему перед добавлением новой.',
  'Delete “{title}” from this browser? Export a backup first if you need it.': 'Удалить схему «{title}» из этого браузера? При необходимости сначала экспортируйте копию.',
  'Removed the chart from this browser': 'Схема удалена из браузера',
  'A chart can have up to 100 rows or rounds.': 'В схеме может быть до 100 рядов или кругов.',
  'This would exceed {limit} symbols.': 'Превышен лимит: {limit} знаков на схему.',
  'There is already a stitch here. Turn off snap or use Select to move it.': 'Здесь уже есть обозначение. Отключите привязку или переместите его инструментом выбора.',
  'This chart has reached {limit} symbols.': 'В схеме уже максимальное число знаков: {limit}.',
  'Added {stitch}': 'Добавлено: {stitch}',
  'Removed selected symbols': 'Выделенные обозначения удалены',
  'Copied {count} symbols': 'Скопировано знаков: {count}',
  'Pasted {count} symbols': 'Вставлено знаков: {count}',
  'Enter a total of 2–36 repeats, including the original.': 'Введите от 2 до 36 повторов, включая оригинал.',
  'Select some symbols or add stitches to the active row first.': 'Выделите обозначения или сначала добавьте их в активный ряд.',
  'Select the sector to repeat, not just its central ring.': 'Выделите сектор для повтора, а не только центральное кольцо.',
  'Select a single row or round before repeating its sector.': 'Перед повтором выберите обозначения в пределах одного ряда или круга.',
  'Created {count} total repeats': 'Всего повторов: {count}',
  'This selection is wider than one repeat sector. Select a smaller sector or repeat the whole round.': 'Выделение шире одного сектора. Сузьте выделение или повторите весь круг.',
  'Choose an off-centre sector to repeat.': 'Выберите сектор вне центра, чтобы повторить его.',
  'A repeated symbol would overlap. Select a smaller or wider-spaced sector.': 'При повторе обозначения наложатся друг на друга. Выберите меньший сектор или увеличьте расстояние между знаками.',
  'Enter a sequence, for example [dc, ch] x 3.': 'Введите последовательность, например [dc, ch] x 3.',
  'Added {count} symbols from sequence': 'Из последовательности добавлено знаков: {count}',
  'Replaced stitch': 'Обозначение заменено',
  'This position is occupied. Shift+click replaces the symbol.': 'Место занято. Нажмите с Shift, чтобы заменить обозначение.',
  'Moved selected symbols': 'Выделенные обозначения перемещены',
  'Nudged selected symbols': 'Выделенные обозначения сдвинуты',
  'Replaced selected symbols': 'Выделенные обозначения заменены',
  'Printable chart': 'Схема для печати',
  'Could not render the print chart.': 'Не удалось подготовить схему к печати.',
  'Renamed chart': 'Название схемы изменено',
  'Created a new chart': 'Создана новая схема',
  'Duplicated the chart': 'Копия схемы создана',
  'Changed chart layout; use Undo to restore coordinates': 'Тип схемы изменён. Отмените действие, чтобы вернуть позиции.',
  'Added a row or round': 'Ряд или круг добавлен',
  'Duplicated the active row': 'Копия активного ряда создана',
  'Removed row; Undo to restore': 'Ряд удалён. Его можно восстановить отменой.',
  'Arranged the active row': 'Активный ряд выровнен',
  'Renamed row': 'Название ряда изменено',
  'Untitled row': 'Ряд без названия',
  'Updated row note': 'Заметка к ряду обновлена',
  'Updated row direction': 'Направление ряда обновлено',
  'Rotated symbols': 'Обозначения повёрнуты',
  'Mirrored symbols': 'Обозначения отражены',
  'Project files must be smaller than 2 MB.': 'Файл проекта должен быть меньше 2 МБ.',
  'Imported as a separate chart': 'Импортировано как отдельная схема',
  'Downloaded editable project': 'Редактируемый проект скачан',
  'Downloaded clean SVG': 'Чистая схема SVG скачана',
  'Downloaded PNG': 'Изображение PNG скачано',
  'Opened local chart': 'Открыта схема из этого браузера',
  'Unsupported chart format or version. Open a Crochet Studio v2 project.': 'Формат или версия не поддерживаются. Откройте проект Crochet Studio v2.',
  'Expected a list of rows.': 'В проекте отсутствует список рядов.',
  'Unknown stitch type.': 'Неизвестный тип петли.',
  'Invalid symbol color. Use a six-digit hex color, e.g. #263e4d.': 'Недопустимый цвет. Используйте шестизначный код, например #263e4d.',
  'Sequence text is too long.': 'Последовательность слишком длинная.',
  'Use at most 8 nested groups.': 'Допускается не больше 8 вложенных групп.',
  'Expected a stitch after the count.': 'После числа укажите обозначение петли.',
  'Expected a stitch after the comma.': 'После запятой укажите обозначение петли.',
  'Enter symbols, for example 3 dc, 2 ch.': 'Введите обозначения, например 3 dc, 2 ch.',
  'Unknown chart template.': 'Неизвестный шаблон схемы.'
});

const DYNAMIC = '#project-list, #rows, #legend, #palette, #row-summary, #tips, #status, #stitch-count, #selection-status, #start-preview, #build-preview, #start-count-label, #start-rows-label, #start-stitch, #build-stitch, #zoom-level, #print-output, #canvas, [contenteditable], [data-i18n-skip]';
const TRANSLATABLE_ATTRIBUTES = ['aria-label', 'title', 'placeholder'];
const RU_PLURALS = new Intl.PluralRules('ru');
let locale = 'en';
let state;

export const getLocale = () => locale;

export function t(english, vars) {
  if (typeof english !== 'string' || !Object.hasOwn(MESSAGES, english)) return english;
  let translation = locale === 'ru' ? MESSAGES[english] : english;
  if (typeof translation !== 'string') translation = translation[RU_PLURALS.select(vars?.count)] ?? translation.other;
  if (!vars) return translation;
  return translation.replace(/\{([a-zA-Z]+)\}/g, (original, name) => (
    Object.hasOwn(vars, name) ? String(vars[name]) : original
  ));
}

function captureStaticPage(doc) {
  const values = [];
  const remember = (get, put, raw) => {
    const english = raw?.trim();
    if (!english || typeof MESSAGES[english] !== 'string' || !Object.hasOwn(MESSAGES, english)) return;
    const start = raw.indexOf(english);
    values.push({get, put, english, leading: raw.slice(0, start), trailing: raw.slice(start + english.length), last: raw});
  };
  // Only remember allowlisted source strings once. Never rescan rendered chart or print content.
  const text = doc.createTreeWalker(doc.documentElement, 4); // NodeFilter.SHOW_TEXT
  for (let node = text.nextNode(); node; node = text.nextNode()) {
    if (node.parentElement?.closest(DYNAMIC + ', script, style, template, noscript, input, textarea, kbd, svg')) continue;
    const current = node;
    remember(() => current.data, value => { current.data = value; }, current.data);
  }
  for (const element of doc.querySelectorAll('[aria-label], [title], [placeholder], meta[name="description"]')) {
    if (element.parentElement?.closest(DYNAMIC) || element.matches('[contenteditable], [data-i18n-skip]')) continue;
    const attrs = element.matches('meta[name="description"]') ? ['content'] : TRANSLATABLE_ATTRIBUTES;
    for (const attr of attrs) remember(() => element.getAttribute(attr), value => element.setAttribute(attr, value), element.getAttribute(attr));
  }
  return values;
}

function applyLocale() {
  const {doc, toggle, label, values} = state;
  doc.documentElement.lang = locale;
  for (const node of values) {
    // If application code replaced a static value, it owns that value now.
    if (node.get() !== node.last) continue;
    const value = node.leading + t(node.english) + node.trailing;
    if (value !== node.last) node.put(value);
    node.last = value;
  }
  const russian = locale === 'ru';
  label.textContent = russian ? 'EN' : 'RU';
  label.lang = russian ? 'en' : 'ru';
  const action = russian ? 'Переключить интерфейс на английский' : 'Switch interface to Russian';
  toggle.setAttribute('aria-label', label.textContent + ' · ' + action);
  toggle.title = action;
  // Keep the visible short caption in each spoken command for voice control.
  doc.getElementById('read-prev')?.setAttribute('aria-label', t('Prev') + ' · ' + t('Previous row'));
  doc.getElementById('read-next')?.setAttribute('aria-label', russian ? t('Next') + ' · ' + t('Next row') : t('Next row'));
  doc.dispatchEvent(new doc.defaultView.CustomEvent('loopwork:locale', {bubbles: true, detail: {locale}}));
}

/** Explicit opt-in; emits loopwork:locale on document after the initial render and every toggle. */
export function initLocale() {
  if (state || typeof document === 'undefined') return locale;
  const header = document.querySelector('header.topbar');
  if (!header) return locale;
  locale = document.defaultView.navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en';
  try {
    const stored = document.defaultView.localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'ru') locale = stored;
  } catch {
    // Keep an in-memory preference if browser storage is disabled.
  }
  const values = captureStaticPage(document);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'locale-toggle';
  toggle.className = 'icon-button soft';
  const label = document.createElement('span');
  toggle.append(label);
  const exportButton = document.getElementById('export-toggle');
  header.insertBefore(toggle, exportButton?.parentElement === header ? exportButton : null);
  state = {doc: document, toggle, label, values};
  toggle.addEventListener('click', () => {
    locale = locale === 'ru' ? 'en' : 'ru';
    try { document.defaultView.localStorage.setItem(STORAGE_KEY, locale); } catch { /* still toggle */ }
    applyLocale();
  });
  applyLocale();
  return locale;
}
