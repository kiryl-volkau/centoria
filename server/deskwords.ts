// Russian for the fixed words on an island's computer, for the visitor's translation beside the screen.
// Their English stands in devices/words.ts. Anything else on a page is translated by a local model.
const WORDS = `Places that open by name:|Места открываются по названию:
start|начало
mail|почта
square|площадь
library|библиотека
code|код
apps|программы
files|файлы
manual|справка
Start|Начало
Seated here:|За компьютером:
Guest|Гость
Letters to one person or more|Письма одному или нескольким людям
Short posts that everybody here can read|Короткие записи, которые видят все здешние
Documents that everybody here can read and revise|Документы, которые все могут читать и править
Folders of files with every earlier version|Папки с файлами и всеми прежними версиями
Pages and programs that people here have published, to use, to read or to copy|Страницы и программы здешних людей: открыть, прочитать или скопировать
Your own files, and a place to begin a page or a program|Ваши файлы, здесь же можно начать страницу или программу
How this computer works|Как устроен этот компьютер
Your post is on the square.|Ваша запись на площади.
Your reply is on the square.|Ваш ответ на площади.
Your letter is sent.|Письмо отправлено.
The document is saved. Everybody here can read it.|Документ сохранён. Его могут прочитать все.
Your text is added to the document.|Ваш текст добавлен в документ.
The program is stopped.|Программа остановлена.
The program is running.|Программа работает.
newer|новее
older|старее
There is nothing here yet.|Здесь пока ничего нет.
This page does not exist.|Такой страницы нет.
Nothing and nobody here has that name.|Ни у кого и ни у чего здесь нет такого имени.
There is no program with that name.|Программы с таким именем нет.
Problem|Ошибка
The request failed.|Не получилось.
This request was refused.|В этом отказано.
Nothing was written, so nothing was sent.|Ничего не написано, поэтому ничего не отправлено.
This is too long. Make it shorter and send it again.|Слишком длинно. Сократите и отправьте снова.
The service does not answer.|Служба не отвечает.
Post|Запись
Reply to|Ответить
in reply to|в ответ на
new posts|новые записи
replies|ответы
New post to everybody|Новая запись для всех
post|отправить
unread letters|непрочитанные письма
New letter from|Новое письмо от
received|полученные
sent|отправленные
New letter|Новое письмо
Write a letter to|Написать письмо
To|Кому
From|От кого
Subject|Тема
no subject|без темы
Text|Текст
send|отправить
Your answer to|Ваш ответ
Answer to|Ответ на
Words in a title or text|Слова из названия или текста
No document has these words.|Документов с такими словами нет.
Add to the end|Добавить в конец
New document|Новый документ
Title|Название
Text of the document|Текст документа
save|сохранить
revise|править
history|история
revision|версия
latest revision|последняя версия
open|открыть
your own|ваша
Files|Файлы
copy into my files|скопировать в мои файлы
Made from a copy of|Сделано из копии
running|работает
stopped|остановлена
failed|не запустилась
stop|остановить
current|текущая
Releases|Выпуски
Program output|Вывод программы
open to everybody here|открыто для всех
Name of a new page|Имя новой страницы
Name of a new program for a controller board|Имя новой программы для платы управления
begin|начать
Write a name in plain letters into the field first.|Сначала впишите в поле имя простыми буквами.
Publish this folder for everybody under the name|Опубликовать папку для всех под именем
publish|опубликовать
publish this page as|опубликовать страницу как
put this text into the library|положить текст в библиотеку
keep|сохранить версию
Earlier versions|Прежние версии
folder|папка
Terminal|Командная строка
File text|Текст файла
The file is saved. Only you can see it until it is published.|Файл сохранён. Пока он не опубликован, его видите только вы.
The page is saved. Only you can see it. One of the buttons here publishes it for everybody.|Страница сохранена, видите её только вы. Одна из кнопок опубликует её для всех.
This file does not exist yet. Write it and save.|Такого файла ещё нет. Напишите его и сохраните.
Published. Everybody here can open it on the page \`apps\`. Its name is|Опубликовано. Все могут открыть её на странице \`apps\`. Её имя:`;
const RU = new Map(WORDS.split('\n').map((l) => l.split('|') as [string, string]));
/** The help pages and what the machine says, for a village that reads Russian. Literals between backticks stay what they are. */
const PAGES = new Map(`What the program had saved is gone.|То, что программа сохранила, удалено.
Only a seated person can do this.|Это может только тот, кто сидит за компьютером.
The storage is full.|Место закончилось.
Nobody here has that name. Choose one of the people below.|Здесь никого так не зовут. Выберите кого-нибудь из списка ниже.
based on revision|на основе версии
remove everything it has saved|удалить всё, что она сохранила
start this release|запустить этот выпуск
Other maintainers|Кто ещё за ней следит
The page \`files\` sends a folder of yours here with the field for a new version.|Папку сюда отправляет страница \`files\`, в поле для новой версии.
all settings of the code host|все настройки хранилища кода
More files, not shown:|Ещё файлы, здесь не показаны:
Keep this version on the page \`code\`. What has changed:|Сохранить эту версию на странице \`code\`. Что изменилось:
This version is kept. Everybody here can read it on the page \`code\`.|Версия сохранена. Её могут прочитать все на странице \`code\`.
Nothing has changed since the last version.|С прошлой версии ничего не изменилось.
This is your own copy. Change it here and publish it under a name of your own.|Это ваш собственный список. Измените его здесь и опубликуйте под своим именем.
The words are in the field. They are not sent yet.|Слова стоят в поле. Они ещё не отправлены.
Nothing on the page has changed.|На странице ничего не изменилось.
There is no more in that direction.|Дальше в эту сторону ничего нет.
This page is a published program. Its files can be read at|Эта страница — опубликованная программа. Её файлы можно прочитать здесь:
Stopped:|Остановлено:
This page has a mistake in its script:|В скрипте этой страницы ошибка:
The page asked a question in a small window, which nobody can answer here:|Страница задала вопрос в маленьком окне, а ответить в нём здесь нельзя:
Your home folder is full, so the program was stopped. Remove some files with \`rm\` before you go on.|Ваша домашняя папка заполнена, поэтому программа остановлена. Прежде чем продолжать, удалите часть файлов командой \`rm\`.
There is room in your home folder again.|В домашней папке снова есть место.
The shell has ended. The next line begins a new one.|Командная строка закрылась. Следующая строка откроет новую.
The command is still running or waits for more. \`Control+c\` ends it.|Команда ещё работает или ждёт продолжения. \`Control+c\` её остановит.
Write between the marks and add what the page needs. In the script, \`shared.list(name)\`, \`shared.add(name, value)\`, \`shared.get(name)\` and \`shared.set(name, value)\` read and save what all visitors see. \`shared.me\` is the account name of the visitor.|Пишите между метками и добавляйте то, что нужно странице. В скрипте \`shared.list(name)\`, \`shared.add(name, value)\`, \`shared.get(name)\` и \`shared.set(name, value)\` читают и сохраняют то, что видят все посетители. \`shared.me\` — имя учётной записи посетителя.
The board runs this file each time an input changes. \`in1\` to \`in4\` hold numbers from \`0\` to \`1\`. Set \`out1\` to \`out4\` to a number from \`0\` to \`1\`. Values kept in \`memory\` stay for the next time.|Плата выполняет этот файл каждый раз, когда меняется вход. В \`in1\` – \`in4\` лежат числа от \`0\` до \`1\`. Присвойте \`out1\` – \`out4\` число от \`0\` до \`1\`. Значения в \`memory\` сохраняются до следующего раза.
The text is saved. Only you can see it. One button puts it into the library, another makes a page of it for everybody.|Текст сохранён. Его видите только вы. Одна кнопка кладёт его в библиотеку, другая делает из него страницу для всех.
The program is saved. A board has it only after it is written onto the board, and for that the board has to lie in reach of this seat.|Программа сохранена. На плате она окажется, только когда её туда запишут, а для этого плата должна лежать рядом, под рукой.
A controller board runs JavaScript only. \`in1\` to \`in4\` hold numbers from \`0\` to \`1\`, and the program sets \`out1\` to \`out4\`.|Плата управления выполняет только JavaScript. В \`in1\` – \`in4\` лежат числа от \`0\` до \`1\`, а программа задаёт \`out1\` – \`out4\`.
The file is saved. Everybody here can read it.|Файл сохранён. Его могут прочитать все.
The display is not available. The terminal can still be used.|Экран недоступен. Командная строка работает.
The places on this computer|Места на этом компьютере
The first field sends a post to everybody. The field below a post sends a reply.|Первое поле отправляет запись всем. Поле под записью отправляет ответ.
New letters are open on the page, with a field for the answer. The names at the bottom begin a new letter.|Новые письма открыты прямо на странице, рядом поле для ответа. Имена внизу начинают новое письмо.
A title opens a document. The last field of the page saves a new one. The field below a document adds to its end.|Заголовок открывает документ. Последнее поле страницы сохраняет новый. Поле под документом добавляет текст в его конец.
Everything that people here have published, with its author and its files.|Всё, что опубликовали здешние люди, с автором и файлами.
Your own files. A folder has fields to publish it and to keep a version of it. A text file has a button that puts it into the library.|Ваши файлы. У папки есть поля, чтобы её опубликовать и чтобы сохранить версию. У текстового файла есть кнопка, которая кладёт его в библиотеку.
Folders whose earlier versions are kept, with the name of whoever changed them.|Папки с прежними версиями и именами тех, кто их менял.
A place opens by its name. The name of a program opens it, and the name of a person begins a letter.|Место открывается по названию. Имя программы открывает её, а имя человека начинает письмо.
Words in a field are sent with the button next to it or with \`Enter\`.|Слова из поля отправляет кнопка рядом или клавиша \`Enter\`.
Making a page|Как сделать страницу
A page is a folder with one file called \`index.html\`.|Страница — это папка с одним файлом \`index.html\`.
The file needs only what the page shows, in HTML. The frame around it and a plain look are added when it is missing.|В файле нужно только то, что страница показывает, на HTML. Обрамление и простой вид добавятся сами, если их нет.
Publishing the folder under a short name makes the page open for everybody at \`name.apps.local\`.|Если опубликовать папку под коротким именем, страница откроется для всех по адресу \`name.apps.local\`.
Publishing again under the same name replaces the page. What visitors have saved stays.|Новая публикация под тем же именем заменяет страницу. То, что сохранили посетители, остаётся.
A script in the page can save values that all its visitors see.|Скрипт на странице может сохранять значения, которые видят все посетители.
the saved list, empty at first|сохранённый список, сначала пустой
adds one value to the end of the list and returns the list|добавляет одно значение в конец списка и возвращает список
removes one value from the list. The first has place \`0\`.|убирает из списка одно значение. У первого место \`0\`.
a single saved value, or \`null\`|одно сохранённое значение или \`null\`
saves a single value in place of the old one|сохраняет одно значение вместо прежнего
account name of the visitor|имя учётной записи посетителя
Each call answers at once and needs no waiting. A value can be text, a number, a list or an object. One name holds up to 256 KB, one page up to 8 MB.|Каждый вызов отвечает сразу, ждать не нужно. Значением может быть текст, число, список или объект. Под одним именем помещается до 256 КБ, на одной странице до 8 МБ.
Scripts and pictures from other addresses cannot be reached. Small windows such as \`prompt\` cannot be answered. Use fields and buttons in the page.|Скрипты и картинки с других адресов недоступны. На маленькие окна вроде \`prompt\` ответить нельзя. Используйте поля и кнопки на самой странице.
Reading and changing a program|Как прочитать и изменить программу
The page of a program shows its files. Everybody can read them.|На странице программы видны её файлы. Их могут читать все.
The button there copies the whole program into your files. Your changes do not touch the first one.|Кнопка там копирует всю программу в ваши файлы. Ваши изменения первую не затронут.
The copy can be published under another name. Only the author of a program can publish under its name.|Копию можно опубликовать под другим именем. Под именем программы публиковать может только её автор.
The page of a folder keeps a version with a few words about what has changed, and lists the earlier versions.|Страница папки сохраняет версию с парой слов о том, что изменилось, и показывает прежние версии.
Reference for \`python3\` and \`node\` (in another language)|Справочник по \`python3\` и \`node\` (на другом языке)
The shell|Командная строка
The terminal runs a shell as the seated person. Each person has a separate account.|Командная строка работает от имени того, кто сидит за компьютером. У каждого своя учётная запись.
Files in the home folder \`~\` stay after the person leaves. Other people cannot open them.|Файлы в домашней папке \`~\` остаются, когда человек уходит. Другие открыть их не могут.
The folder \`/home/shared\` is open to everybody. A file saved there in the editor can be read by all. A file made in the terminal is private until \`chmod a+r\`.|Папка \`/home/shared\` открыта для всех. Файл, сохранённый там в редакторе, могут прочитать все. Файл, созданный в командной строке, остаётся личным до \`chmod a+r\`.
Programs started in the terminal stop when the person leaves the desk. Published programs continue.|Программы, запущенные в командной строке, останавливаются, когда человек уходит. Опубликованные продолжают работать.
runs a program or an interactive session|запускает программу или работу по одной строке
keeps the history of a folder|хранит историю папки
reads and changes a database file|читает и меняет файл базы данных
edit a text file|правят текстовый файл
requests a local address|запрашивает местный адрес
talks to the bench|связывается со станком
Installed packages. No others can be downloaded.|Установленные пакеты. Других скачать нельзя.
Only local addresses that end in \`.local\` can be reached.|Доступны только местные адреса, которые кончаются на \`.local\`.
Each home has 256 MB of storage and all homes together 2 GB. The desk has one processor and 2 GB of memory.|У каждой домашней папки 256 МБ места, у всех вместе 2 ГБ. У компьютера один процессор и 2 ГБ памяти.
The full reference is at \`http://docs.local/\`.|Полный справочник лежит на \`http://docs.local/\`.
The code host|Хранилище кода
The code host keeps repositories with their full history. A repository is created on its page and copied with \`git\`.|Хранилище кода держит репозитории со всей их историей. Репозиторий создают на его странице и копируют через \`git\`.
The desk signs the seated person in. \`git push\` needs no password at this desk.|Компьютер сам узнаёт того, кто за ним сидит. Для \`git push\` пароль здесь не нужен.
A repository is public unless it is marked private when it is created.|Репозиторий открыт для всех, если при создании его не отметили как закрытый.
Programs that keep running|Программы, которые работают постоянно
A folder with a program of its own is started and keeps running for everybody, also while its author is away. A folder with only \`index.html\` needs none of this.|Папка со своей программой запускается и работает для всех, даже когда автора нет. Папке, где есть только \`index.html\`, всё это не нужно.
Each published copy is a release that never changes. A new copy replaces the running one only after it answers.|Каждая публикация — это выпуск, который больше не меняется. Новый заменяет работающий, только когда начнёт отвечать.
started with \`node\`|запускается через \`node\`
started with \`python3\` if there is no \`main.js\`|запускается через \`python3\`, если нет \`main.js\`
optional description shown on the apps page|описание для страницы программ, по желанию
optional account names that may also publish, stop and start it|имена учётных записей, которым тоже можно публиковать, останавливать и запускать её, по желанию
The program receives these environment variables.|Программа получает эти переменные окружения.
port on \`127.0.0.1\` where it must answer HTTP requests|порт на \`127.0.0.1\`, где она должна отвечать на запросы HTTP
the only folder where it can write|единственная папка, куда она может писать
its published name|имя, под которым она опубликована
value that only requests from the public address carry|значение, которое есть только у запросов с общего адреса
Each request carries these headers.|У каждого запроса есть эти заголовки.
equal to \`GATE_KEY\` if the request came through the public address|равен \`GATE_KEY\`, если запрос пришёл через общий адрес
account name of the seated person who asks|имя учётной записи того, кто сидит за компьютером
name of the published program that asks|имя опубликованной программы, которая спрашивает
Its address is|Её адрес:
A release has at most 2000 files and 32 MB, without links. A program has a quarter of a processor, 256 MB of memory, 64 processes and 256 MB of data.|В выпуске не больше 2000 файлов и 32 МБ, без ссылок. У программы четверть процессора, 256 МБ памяти, 64 процесса и 256 МБ данных.
If the new copy has a mistake or does not answer within 25 seconds, the previous release continues.|Если в новой копии ошибка или она не отвечает 25 секунд, продолжает работать прежний выпуск.
Two programs can run at the same time. Pages need no place. The page of a program stops it and starts an earlier release.|Одновременно могут работать две программы. Страницам место не нужно. На странице программы её можно остановить или запустить прежний выпуск.
Everybody can read the files of a published program.|Файлы опубликованной программы могут читать все.
If nobody who looks after a program is left, anybody may stop or start it.|Если за программой больше некому следить, остановить или запустить её может любой.
The bench|Станок
A program at this desk can ask the bench to measure the piece that is fixed on it and to work it, while its person is seated.|Программа на этом компьютере может просить станок измерить и обработать закреплённую на нём деталь, пока её человек сидит здесь.
returns the loaded part, its version, its sizes, the readings of the scale and the ruler, and the work under way|возвращает закреплённую деталь, её версию, размеры, показания весов и линейки и то, что станок делает сейчас
cuts the loaded part across one axis at a position in metres from its end|режет закреплённую деталь поперёк одной оси, место указано в метрах от её конца
stops the running operation|останавливает текущую работу
version from the last reading. The cut is refused if the part has changed since.|версия из последнего измерения. Если деталь с тех пор изменилась, станок откажется резать.
optional name of the request. A repeated name returns the first reply and does not cut again.|имя запроса, по желанию. Повторное имя вернёт первый ответ и второй раз не разрежет.
The same requests over HTTP. The header is required.|Те же запросы через HTTP. Заголовок обязателен.
checks a list of operations and returns the time, the energy and what would be left, without touching the piece|проверяет список операций и сообщает время, энергию и что останется, а деталь не трогает
hands a list of operations to the bench, which begins to work and goes on by itself|передаёт список операций станку, он начинает работу и продолжает её сам
A JSON file such as \`list.json\` holds the list itself. A Python or JavaScript file such as \`work.py\` or \`work.js\` is run: it gets the reading of the piece as JSON on its input, and what it prints as JSON is the list.|В файле JSON, например \`list.json\`, лежит сам список. Файл Python или JavaScript, например \`work.py\` или \`work.js\`, выполняется: на вход он получает измерения детали в виде JSON, а напечатанный им JSON и есть список.
A list holds up to 40 operations. They can be mixed freely and in any order.|В списке до 40 операций. Их можно свободно сочетать в любом порядке.
saws the piece through at a place along an axis. The side towards the start, the bottom or the front stays on the bench|распиливает деталь насквозь в указанном месте оси. На станке остаётся сторона, ближняя к началу, низу или переду
takes away what lies inside an outline or a circle, down to a depth. With the whole thickness or more it goes through|убирает всё внутри контура или круга на заданную глубину. Если глубина не меньше толщины, выходит насквозь
keeps what lies inside an outline or a circle and takes the rest away|оставляет то, что внутри контура или круга, и убирает остальное
turns the piece about an axis through its middle. The profile lists places along the axis, each with the radius that stays|обтачивает деталь вокруг оси, которая идёт через её середину. В профиле перечислены места вдоль оси, у каждого радиус, который останется
takes a round hollow out of a face. The profile lists depths from 0 on, each with the radius that goes|выбирает в грани круглую полость. В профиле перечислены глубины, начиная с 0, у каждой радиус, который уйдёт
draws grooves on a face, along lines or as the letters of a text|проводит по грани бороздки: по линиям или буквами текста
\`length\`, \`height\` or \`width\`. Places on it count from the start, the bottom or the front.|\`length\` (длина), \`height\` (высота) или \`width\` (ширина). Места на ней считаются от начала, снизу или спереди.
\`top\`, \`bottom\`, \`front\`, \`back\`, \`start\` or \`end\`|\`top\` (верх), \`bottom\` (низ), \`front\` (перед), \`back\` (зад), \`start\` (начало) или \`end\` (конец)
corners of an outline, each a pair of numbers: to the right and up, from the lower left corner of the face seen from outside. On the top and the bottom the length runs to the right|углы контура, каждый задан парой чисел: вправо и вверх от левого нижнего угла грани, если смотреть снаружи. На верхней и нижней грани длина идёт вправо
the two places of its middle and its radius|два места его середины и радиус
All measures are metres on the piece as it was when it was fixed, also after some of it is gone.|Все размеры в метрах и относятся к детали, какой она была при закреплении, даже если часть её уже убрана.
The tools work wood, plastic, leather, clay, copper and bronze. Iron and stone are too hard for them. The piece has to be plain and fastened to nothing.|Инструмент берёт дерево, пластик, кожу, глину, медь и бронзу. Железо и камень для него слишком твёрдые. Деталь должна быть простой и ни к чему не прикреплённой.
The tool reaches 1 metre to each side from the middle of the bench, 0.4 metres across it, 0.12 metres into a piece and 0.3 metres into a hollow. A piece that is turned needs 0.35 metres of room around its axis and is at most 2 metres long.|Инструмент достаёт на 1 метр в обе стороны от середины станка, на 0,4 метра поперёк, на 0,12 метра вглубь детали и на 0,3 метра в полость. Обтачиваемой детали нужно 0,35 метра вокруг оси, а длина её не больше 2 метров.
A circle has a radius of at least 0.002 metres, an outline has at most 160 corners, and one piece takes at most 48 operations. A list is refused if the piece would fall apart or if nothing would be left. An operation that finds nothing to take away is passed over, so a list that was stopped can be run again.|Радиус круга не меньше 0,002 метра, в контуре не больше 160 углов, одна деталь выдерживает не больше 48 операций. Список не принимается, если деталь развалится или если от неё ничего не останется. Операция, которой нечего убирать, пропускается, поэтому прерванный список можно запустить ещё раз.
An operation takes as long as the way of the tool and the amount that comes off ask for. Metal takes much longer than wood. What comes off lies on a heap beside the bench.|Операция длится столько, сколько требуют путь инструмента и количество снятого. Металл обрабатывается намного дольше дерева. Всё снятое лежит кучей рядом со станком.
Two pieces fastened with a pin turn about a round hole, or about the middle of a turned piece.|Две детали, скреплённые штифтом, вращаются вокруг круглого отверстия или вокруг середины точёной детали.
The bench keeps with a piece which file it was worked with.|Станок запоминает для детали, каким файлом её обработали.
Replies|Ответы
The bench refuses to work if it has not been allowed. It stops if the person leaves the desk. Operations that are finished stay, and the one under way leaves no mark.|Станок отказывается работать, если его не разрешили. Он останавливается, если человек ушёл от компьютера. Законченные операции остаются, а начатая не оставляет следа.
Controller programs|Программы для платы
A controller program is one JavaScript file. The board runs it from top to bottom each time an input changes.|Программа для платы — это один файл JavaScript. Плата выполняет его сверху донизу каждый раз, когда меняется вход.
numbers from the inputs, or \`null\` if nothing is connected|числа со входов или \`null\`, если ничего не подключено
set these to a number for the outputs. An output that is not set is \`0\`.|присвойте им число для выходов. Выход, который не задан, равен \`0\`.
Instead, a file can have one function called \`wake\`. The board then calls the function, which returns an object with these parts.|Вместо этого в файле может быть одна функция \`wake\`. Тогда плата вызывает её, а она возвращает объект с такими частями.
object with a number for each of \`in1\` to \`in4\`, or \`null\` if nothing is connected|объект с числом для каждого из \`in1\` – \`in4\` или \`null\`, если ничего не подключено
what was kept at the end of the previous run, at first \`{}\`|то, что сохранилось в конце прошлого запуска, сначала \`{}\`
clock of the board in milliseconds|часы платы в миллисекундах
\`power\`, \`input\`, \`timer\`, \`restart\` or \`install\`|\`power\`, \`input\`, \`timer\`, \`restart\` или \`install\`
object with a number from \`-1\` to \`1\` for each of \`out1\` to \`out4\` that is set|объект с числом от \`-1\` до \`1\` для каждого заданного из \`out1\` – \`out4\`
optional value that can be written as JSON. It is kept for the next call.|значение, которое можно записать как JSON, по желанию. Оно сохраняется до следующего вызова.
optional milliseconds until the next call without a change, at least \`20\`|через сколько миллисекунд вызвать снова, если ничего не изменится, не меньше \`20\`, по желанию
optional text or list of texts, at most 20 lines of 200 characters|текст или список текстов, не больше 20 строк по 200 знаков, по желанию
Ports|Контакты
Light, switch and level values go from \`0\` to \`1\`. Motor and actuator values go from \`-1\` to \`1\`. A compass gives radians.|Свет, выключатель и уровень — от \`0\` до \`1\`. Мотор и привод — от \`-1\` до \`1\`. Компас даёт радианы.
Only standard JavaScript is available. \`Date\` follows the clock of the board. Variables outside \`memory\` are lost after each run.|Доступен только обычный JavaScript. \`Date\` идёт по часам платы. Переменные вне \`memory\` пропадают после каждого запуска.
The file has at most 256 KB, \`memory\` 32 KB and the working space 8 MB. One run has at most 100 milliseconds.|Файл не больше 256 КБ, \`memory\` не больше 32 КБ, рабочая память 8 МБ. Один запуск длится не больше 100 миллисекунд.
If a run fails or takes too long, all outputs go to zero and \`memory\` keeps its last value.|Если запуск не удался или затянулся, все выходы становятся нулём, а \`memory\` хранит последнее значение.
A program is written to a board that lies beside this computer, in reach of whoever sits at it. Later changes to the file do not change the board.|Программу записывают на плату, которая лежит рядом с компьютером, под рукой у того, кто за ним сидит. Если потом изменить файл, плата не изменится.
the program ended|программа завершилась
the program does not answer|программа не отвечает
it used more than 256 MB of memory|она заняла больше 256 МБ памяти
its data is larger than 256 MB|её данные больше 256 МБ
Only its author can change this program. A copy under another name can be changed.|Эту программу может менять только её автор. Копию под другим именем менять можно.
There is no program with that name. The page \`apps\` lists them.|Программы с таким именем нет. Все они перечислены на странице \`apps\`.
There is no such release.|Такого выпуска нет.
Another program is being started. Try again in a moment.|Сейчас запускается другая программа. Попробуйте чуть позже.
Somebody else is publishing right now. Try again in a moment.|Сейчас публикует кто-то другой. Попробуйте чуть позже.
Stop the program first.|Сначала остановите программу.
There is no such file in this program.|В этой программе нет такого файла.
That file is not a short text.|Этот файл — не короткий текст.
This program is not running. The page \`apps\` lists the ones that are.|Эта программа не запущена. Запущенные перечислены на странице \`apps\`.
This program does not answer.|Эта программа не отвечает.
The folder contains a link or a special file. Only plain files can be published.|В папке есть ссылка или особый файл. Публиковать можно только обычные файлы.
The page \`index.html\` is still empty. Write something in it first.|Страница \`index.html\` пока пустая. Сначала напишите в ней что-нибудь.
The folder is empty. It needs a file named \`index.html\`.|Папка пустая. В ней нужен файл \`index.html\`.
There is no room for another release of this size.|Для ещё одного выпуска такого размера нет места.
The folder could not be read. Look at its files on the page \`files\`.|Папку не удалось прочитать. Посмотрите её файлы на странице \`files\`.
There is no such file. The page \`files\` lists what is there.|Такого файла нет. Всё, что есть, перечислено на странице \`files\`.
That is a folder, not a file.|Это папка, а не файл.
That file belongs to somebody else or cannot be changed.|Этот файл чужой, или его нельзя менять.
That is not a file name. A name looks like \`notes.txt\` or \`folder/index.html\`.|Это не имя файла. Имя выглядит как \`notes.txt\` или \`folder/index.html\`.
That file is not text.|Этот файл — не текст.
That file is too large.|Этот файл слишком большой.
Your home folder is full. It holds at most 256 MB. Remove something first, then try again.|Ваша домашняя папка заполнена. В ней помещается не больше 256 МБ. Сначала удалите что-нибудь, потом попробуйте снова.
Choose a folder of your own inside the home folder.|Выберите свою папку внутри домашней.
Say in a few words what has changed.|Напишите в нескольких словах, что изменилось.
Your repositories are full.|Ваши репозитории заполнены.
The version is kept in the folder, but it could not be sent to the page \`code\`.|Версия сохранена в папке, но отправить её на страницу \`code\` не удалось.
It could not be copied.|Скопировать не удалось.
It needs a short name in plain letters, for example two words joined by a dash.|Нужно короткое имя простыми буквами, например два слова через чёрточку.
The file is empty. Write something first.|Файл пустой. Сначала напишите что-нибудь.
The folder is too large. A release has at most 32 MB.|Папка слишком большая. В выпуске не больше 32 МБ.
This page is out of date. Open the file again.|Эта страница устарела. Откройте файл заново.
There is nothing at that address.|По этому адресу ничего нет.
Published. Everybody here can open it on the page \`apps\`. Its name is|Опубликовано. Все могут открыть её на странице \`apps\`. Её имя:`.split('\n').map((l) => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)] as const; }));
const TIDY = (s: string): string => s.replace(/`/g, '').replace(/\s+/g, ' ').trim();
const PLAIN = new Map([...PAGES, ...RU].map(([k, v]) => [TIDY(k), TIDY(v)]));

const BACK = new Map([...PLAIN].map(([en, ru]) => [ru, en]));
/** The same line for somebody who reads English and looks at the machine of the Russian village. */
export const deskEnglish = (line: string): string | undefined => BACK.get(TIDY(line));
const PLACES = ['start', 'mail', 'square', 'library', 'code', 'apps', 'files', 'manual'], PLACE = new Map(PLACES.map((x) => [PLAIN.get(x)!.toLowerCase(), x]));
/** A place of the computer named in Russian, as the machine knows it. */
export const placeCalled = (name: string): string | undefined => PLACE.get(name.trim().toLowerCase().replace(/^страниц[ау]\s+/, '').replace(/[«»"]/g, ''));
const ROMAN: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
/** Short names of published things stand in addresses, which know Latin letters only. */
export const roman = (s: string): string => s.replace(/[а-яё]/gi, (c) => ROMAN[c.toLowerCase()] ?? '');
/** What stands behind the account of a step, in the words of whoever sits there. */
const TAILS: [RegExp, (me: boolean, m: RegExpExecArray) => string][] = [
  [/^The letter is sent\./, () => 'Письмо отправлено.'],
  [/^It stands in the square now, where everybody can read it\./, () => 'Теперь это на площади, прочитать могут все.'],
  [/^Everybody here can open it now\./, () => 'Теперь это могут открыть все здешние.'],
  [/^Nothing is sent yet\. Still empty: ((?:"[^"]*"(?:, )?)+)\./, (_me, m) => 'Пока ничего не отправлено. Ещё пусто: ' + m[1]!.replace(/"([^"]*)"/g, (_x, l: string) => `«${PLAIN.get(l) ?? l}»`) + '.'],
  [/^The words stand in the field and nobody else has them yet\./, () => 'Слова стоят в поле, и никто другой их пока не видит.'],
  [/^These very words are published already, and everybody here can open them\./, () => 'Эти самые слова уже опубликованы, и каждый здесь может их открыть.'],
  [/^It is kept in (?:your|my) files\. Others still open it as (?:you|I) last published it\./, (me) => (me ? 'Это лежит в моих файлах. Другие пока открывают то, что я опубликовал в прошлый раз.' : 'Это лежит в твоих файлах. Другие пока открывают то, что было опубликовано в прошлый раз.')],
  [/^It is kept in (?:your|my) files\. Nobody else can open it until (?:you|I) publish it\./, (me) => (me ? 'Это лежит в моих файлах. Никто другой не откроет, пока я не опубликую.' : 'Это лежит в твоих файлах. Никто другой не откроет, пока ты не опубликуешь.')],
  [/^On a board it does nothing until (?:you|I) put it there\./, (me) => (me ? 'На плате это не заработает, пока я не запишу туда.' : 'На плате это не заработает, пока ты не запишешь туда.')],
  [/^(?:You|I) did this before and nothing new came of it\./, (me) => (me ? 'Это уже было, и ничего нового не вышло.' : 'Это уже было, и ничего нового не вышло.')],
  [/^The next step is another one\./, () => 'Нужен другой шаг.'],
];
const DID: [RegExp, string, string, (m: RegExpExecArray, who: (name: string) => string) => string][] = [
  [/^opened an empty letter to (.+)$/, 'открыл', 'открыла', (m, who) => `пустое письмо, кому: ${who(m[1]!)}`],
  [/^opened the manual at the chapter (.+)$/, 'открыл', 'открыла', (m) => `справку, главу ${m[1]}`],
  [/^opened the file (.+)$/, 'открыл', 'открыла', (m) => `файл ${m[1]}`],
  [/^opened (.+)$/, 'открыл', 'открыла', (m) => `страницу «${PLAIN.get(m[1]!) ?? m[1]}»`],
  [/^clicked "(.*)"$/s, 'нажал', 'нажала', (m) => `«${PLAIN.get(m[1]!) ?? m[1]}»`],
  [/^wrote "(.*)" into "(.*)"$/s, 'написал', 'написала', (m) => `«${m[1]}» в поле «${PLAIN.get(m[2]!) ?? m[2]}»`],
  [/^pressed (\w+)$/, 'нажал', 'нажала', (m) => m[1]!],
  [/^entered (.+)$/s, 'ввёл', 'ввела', (m) => `команду ${m[1]}`],
  [/^saved the file (.+)$/, 'сохранил', 'сохранила', (m) => `файл ${m[1]}`],
  [/^published (.+)$/, 'опубликовал', 'опубликовала', (m) => m[1]!],
  [/^withdrew (.+)$/, 'снял с публикации', 'сняла с публикации', (m) => m[1]!],
  [/^took the program (.+) for the board$/s, 'взял', 'взяла', (m) => `для платы программу ${m[1]}`],
  [/^moved the page$/, 'прокрутил', 'прокрутила', () => 'страницу'],
  [/^looked at the screen$/, 'посмотрел', 'посмотрела', () => 'на экран'],
];
/** The Russian account of a step at the computer, as it is told to whoever took it or as they remember it. undefined for anything else. */
export function deskStep(line: string, woman: boolean, who: (name: string) => string): string | undefined {
  const own = /^At the computer: /.test(line), s = line.replace(/^At the computer: /, ''), start = /^(You|I) (tried this and it did not work: )?/.exec(s); if (!start) return undefined;
  const me = start[1] === 'I', failed = !!start[2]; let head = s.slice(start[0].length); const tail: string[] = [];
  // The account ends where the first of the fixed sentences begins.
  let at = head.length; for (const [re] of TAILS) { const m = new RegExp('(?<=[.] )' + re.source.slice(1)).exec(head); if (m && m.index < at) at = m.index; }
  let rest = head.slice(at); head = head.slice(0, at).trim();
  if (failed) { const cut = /^(.*?[^.])\. (\p{Lu}.*)$/su.exec(head); if (cut) { head = cut[1]!; tail.push(PLAIN.get(cut[2]!) ?? cut[2]!); } }
  head = head.replace(/\.$/, '');
  while (rest) { const hit = TAILS.map(([re, f]) => ({ m: re.exec(rest), f })).find((x) => x.m); if (!hit) return undefined; tail.push(hit.f(me, hit.m!)); rest = rest.slice(hit.m![0].length).trim(); }
  for (const [re, he, she, f] of DID) { const m = re.exec(head); if (m) return [(own ? 'За компьютером: ' : '') + (me ? 'я ' : 'ты ').replace(/^./, (c) => (own ? c : c.toUpperCase())) + (failed ? `${woman ? 'попробовала' : 'попробовал'}, но не вышло: ` : '') + (woman ? she : he) + ' ' + f(m, who) + '.', ...tail].join(' '); }
  return undefined;
}
/** The Russian of a fixed line, also of "name: what it is" and of a list of names. undefined when a part of it is somebody's own words. */
export function deskRussian(line: string): string | undefined {
  const page = PAGES.get(line); if (page) return page;
  const s = TIDY(line), whole = PLAIN.get(s);
  if (whole) return whole;
  const news = /^(.+) (new posts|unread letters): (\d+)$/.exec(s), seat = /^Seated here: (.+?)(?: [a-z]+\d+)?$/.exec(s);
  if (news) { const a = deskRussian(news[1]!); return a && `${a}, ${PLAIN.get(news[2]!)}: ${news[3]}`; }
  if (seat) return `За компьютером: ${PLAIN.get(seat[1]!) ?? seat[1]}`;
  const cut = s.indexOf(': '), head = cut > 0 ? PLAIN.get(s.slice(0, cut)) ?? PLAIN.get(s.slice(0, cut + 1))?.replace(/:$/, '') : undefined;
  if (!head) return undefined;
  const rest = s.slice(cut + 2), tail = PLAIN.get(rest) ?? (rest.includes(', ') && rest.split(', ').every((x) => PLAIN.has(x)) ? rest.split(', ').map((x) => PLAIN.get(x)).join(', ') : undefined) ?? (/^Guest guest\d+$/.test(rest) ? 'Гость' : undefined);
  return tail && `${head}: ${tail}`;
}
